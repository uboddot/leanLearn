package com.leanLearn.backend.controller;

import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.SecurityConfig;
import com.leanLearn.backend.model.dto.UserDTO;
import com.leanLearn.backend.model.dto.UserUpdateRequest;
import com.leanLearn.backend.services.AuthService;
import com.leanLearn.backend.services.JwtService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(AuthController.class)
@Import({SecurityConfig.class, JwtService.class, AuthCookie.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class AuthControllerTest {

    static final String SECRET = "bGVhbmxlYXJuLXRlc3Qtb25seS1qd3Qtc2VjcmV0LW5vdC1mb3ItcHJvZHVjdGlvbg==";
    private static final String BODY = "{\"username\":\"anna\",\"password\":\"secret123\"}";
    private static final String REGISTER_BODY =
            "{\"username\":\"anna\",\"password\":\"secret123\",\"registrationCode\":\"code\"}";
    private static final UserDTO ANNA = new UserDTO("u1", "anna", true, true, false);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private AuthService authService;

    @Test
    void loginSetsHttpOnlyCookie() throws Exception {
        when(authService.login(any())).thenReturn(ANNA);
        when(authService.tokenFor(ANNA)).thenReturn("tok");

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"u1\",\"username\":\"anna\"}"))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, allOf(
                        containsString(AuthCookie.NAME + "=tok"),
                        containsString("HttpOnly"),
                        containsString("SameSite=Strict"),
                        containsString("Path=/api"))));
    }

    @Test
    void loginWithWrongCredentialsIsUnauthorized() throws Exception {
        when(authService.login(any())).thenThrow(new ResponseStatusException(HttpStatus.UNAUTHORIZED));

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
    }

    @Test
    void registerCreatesUserAndSetsCookie() throws Exception {
        when(authService.register(any())).thenReturn(ANNA);
        when(authService.tokenFor(ANNA)).thenReturn("tok");

        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(REGISTER_BODY))
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString(AuthCookie.NAME + "=tok")));
    }

    @Test
    void registerRejectsShortPassword() throws Exception {
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"anna\",\"password\":\"short\",\"registrationCode\":\"code\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void registerWithoutCodeIsBadRequest() throws Exception {
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isBadRequest());
    }

    @Test
    void registerWithWrongCodeIsForbidden() throws Exception {
        when(authService.register(any())).thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN));

        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(REGISTER_BODY))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
    }

    @Test
    void logoutClearsCookie() throws Exception {
        mockMvc.perform(post("/api/auth/logout"))
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, allOf(
                        containsString(AuthCookie.NAME + "="),
                        containsString("Max-Age=0"))));
    }

    @Test
    void meWithoutCookieIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void meWithInvalidCookieIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/auth/me").cookie(new Cookie(AuthCookie.NAME, "garbage")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void meWithValidCookieReturnsUser() throws Exception {
        when(authService.me("u1")).thenReturn(ANNA);

        mockMvc.perform(get("/api/auth/me").cookie(new Cookie(AuthCookie.NAME, jwtService.generate("u1", false))))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"u1\",\"username\":\"anna\",\"usesAiFeatures\":true}"));
    }

    @Test
    void updateMeReturnsTheUpdatedUser() throws Exception {
        when(authService.updateMe("u1", new UserUpdateRequest(false, null)))
                .thenReturn(new UserDTO("u1", "anna", false, true, false));

        mockMvc.perform(patch("/api/auth/me").cookie(new Cookie(AuthCookie.NAME, jwtService.generate("u1", false)))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"usesAiFeatures\":false}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"u1\",\"username\":\"anna\",\"usesAiFeatures\":false}"));
    }

    @Test
    void updateMeChangesOnlyTheFocusMode() throws Exception {
        when(authService.updateMe("u1", new UserUpdateRequest(null, false)))
                .thenReturn(new UserDTO("u1", "anna", true, false, false));

        mockMvc.perform(patch("/api/auth/me").cookie(new Cookie(AuthCookie.NAME, jwtService.generate("u1", false)))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"focusMode\":false}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"usesAiFeatures\":true,\"focusMode\":false}"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"usesAiFeatures\":\"maybe\"}", "{\"focusMode\":\"maybe\"}"})
    void updateMeRejectsAnInvalidFlag(String body) throws Exception {
        mockMvc.perform(patch("/api/auth/me").cookie(new Cookie(AuthCookie.NAME, jwtService.generate("u1", false)))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
        verify(authService, never()).updateMe(any(), any());
    }

    @Test
    void updateMeWithoutCookieIsUnauthorized() throws Exception {
        mockMvc.perform(patch("/api/auth/me").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"usesAiFeatures\":true}"))
                .andExpect(status().isUnauthorized());
        verify(authService, never()).updateMe(any(), any());
    }
}
