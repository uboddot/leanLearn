package com.leanLearn.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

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
import com.leanLearn.backend.model.CreateVociRequest;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.services.JwtService;
import com.leanLearn.backend.services.VociService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(VociController.class)
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class VociControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private VociService vociService;

    private Cookie loginCookie() {
        return new Cookie(AuthCookie.NAME, jwtService.generate("u1"));
    }

    @Test
    void getAllReturnsWords() throws Exception {
        when(vociService.getAll()).thenReturn(List.of(new VociDTO("1", "danke", "kiitos")));

        mockMvc.perform(get("/api/voci").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("[{\"id\":\"1\",\"original\":\"danke\",\"translation\":\"kiitos\"}]"));
    }

    @Test
    void getAllWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/voci")).andExpect(status().isUnauthorized());
    }

    @Test
    void createReturnsCreatedWord() throws Exception {
        when(vociService.create(new CreateVociRequest("danke", "kiitos")))
                .thenReturn(new VociDTO("1", "danke", "kiitos"));

        mockMvc.perform(post("/api/voci")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\"}"))
                .andExpect(status().isCreated())
                .andExpect(content().json("{\"id\":\"1\",\"original\":\"danke\",\"translation\":\"kiitos\"}"));
    }

    @Test
    void createRejectsBlankOriginal() throws Exception {
        mockMvc.perform(post("/api/voci")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"  \",\"translation\":\"kiitos\"}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).create(any());
    }

    @Test
    void createWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/voci")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\"}"))
                .andExpect(status().isUnauthorized());

        verify(vociService, never()).create(any());
    }

    @Test
    void deleteReturnsNoContent() throws Exception {
        mockMvc.perform(delete("/api/voci/1").cookie(loginCookie()))
                .andExpect(status().isNoContent());

        verify(vociService).delete("1");
    }

    @Test
    void deleteReturnsNotFoundForUnknownId() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND)).when(vociService).delete("missing");

        mockMvc.perform(delete("/api/voci/missing").cookie(loginCookie()))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(delete("/api/voci/1"))
                .andExpect(status().isUnauthorized());

        verify(vociService, never()).delete(any());
    }
}
