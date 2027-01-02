package com.leanLearn.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.SecurityConfig;
import com.leanLearn.backend.model.dto.ExampleDTO;
import com.leanLearn.backend.model.dto.SentenceDTO;
import com.leanLearn.backend.services.JwtService;
import com.leanLearn.backend.services.SentenceService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(SentenceController.class)
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class SentenceControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private SentenceService sentenceService;

    private Cookie loginCookie() {
        return new Cookie(AuthCookie.NAME, jwtService.generate("u1", false));
    }

    @Test
    void generateReturnsTheSentence() throws Exception {
        when(sentenceService.generate("u1", "fi", Set.of(1, 4))).thenReturn(
                new SentenceDTO("Koira juo vettä.", "The dog drinks water.", List.of("koira", "juoda")));

        mockMvc.perform(post("/api/sentences").cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lang\":\"fi\",\"levels\":[1,4]}"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"sentence":"Koira juo vettä.","translation":"The dog drinks water.",
                        "words":["koira","juoda"]}
                        """));
    }

    @Test
    void generateRejectsInvalidRequests() throws Exception {
        for (String body : List.of("{\"lang\":\"fi\",\"levels\":[]}", "{\"lang\":\"fi\",\"levels\":[0]}",
                "{\"lang\":\"fi\",\"levels\":[5]}", "{\"lang\":\"fi\"}", "{\"lang\":\"Finnish\",\"levels\":[1]}",
                "{\"levels\":[1]}")) {
            mockMvc.perform(post("/api/sentences").cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
        verify(sentenceService, never()).generate(any(), any(), any());
    }

    @Test
    void generatePassesServiceErrorsOn() throws Exception {
        when(sentenceService.generate(eq("u1"), eq("fi"), any()))
                .thenThrow(new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS));

        mockMvc.perform(post("/api/sentences").cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lang\":\"fi\",\"levels\":[1]}"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void generateNeedsLogin() throws Exception {
        mockMvc.perform(post("/api/sentences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lang\":\"fi\",\"levels\":[1]}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void suggestExampleReturnsTheSentence() throws Exception {
        when(sentenceService.suggestExample("u1", "fi", "7"))
                .thenReturn(new ExampleDTO("Aurinko paistaa.", "The sun is shining."));

        mockMvc.perform(post("/api/sentences/example").cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lang\":\"fi\",\"vociId\":\"7\"}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"sentence\":\"Aurinko paistaa.\",\"translation\":\"The sun is shining.\"}"));
    }

    @Test
    void suggestExampleRejectsInvalidRequests() throws Exception {
        for (String body : List.of("{\"lang\":\"fi\"}", "{\"lang\":\"fi\",\"vociId\":\" \"}", "{\"vociId\":\"7\"}",
                "{\"lang\":\"Finnish\",\"vociId\":\"7\"}", "{\"lang\":\"fi\",\"vociId\":\"" + "x".repeat(256) + "\"}")) {
            mockMvc.perform(post("/api/sentences/example").cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
        verify(sentenceService, never()).suggestExample(any(), any(), any());
    }

    @Test
    void suggestExamplePassesServiceErrorsOnAndNeedsLogin() throws Exception {
        when(sentenceService.suggestExample("u1", "fi", "9"))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));

        mockMvc.perform(post("/api/sentences/example").cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lang\":\"fi\",\"vociId\":\"9\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/sentences/example")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lang\":\"fi\",\"vociId\":\"9\"}"))
                .andExpect(status().isUnauthorized());
    }
}
