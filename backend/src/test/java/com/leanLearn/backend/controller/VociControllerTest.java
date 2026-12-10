package com.leanLearn.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Collections;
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
import com.leanLearn.backend.model.LevelChangeDTO;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.model.VociRequest;
import com.leanLearn.backend.services.JwtService;
import com.leanLearn.backend.services.VociService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(VociController.class)
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class VociControllerTest {

    private static final Instant AT = Instant.parse("2026-12-09T12:00:00Z");
    private static final VociDTO DANKE = new VociDTO("1", "danke", "kiitos", 1, AT, List.of(), AT);
    private static final String DANKE_JSON = "{\"id\":\"1\",\"original\":\"danke\",\"translation\":\"kiitos\","
            + "\"level\":1,\"levelChangedAt\":\"2026-12-09T12:00:00Z\",\"examples\":[],"
            + "\"createdAt\":\"2026-12-09T12:00:00Z\"}";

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
    void getAllReturnsTheWordsOfTheLoggedInUser() throws Exception {
        when(vociService.getAll("u1")).thenReturn(List.of(DANKE));

        mockMvc.perform(get("/api/voci").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("[" + DANKE_JSON + "]"));
    }

    @Test
    void getAllWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/voci")).andExpect(status().isUnauthorized());
    }

    @Test
    void getLevelChangesReturnsTheHistoryOfTheLoggedInUser() throws Exception {
        when(vociService.getLevelChanges("u1")).thenReturn(List.of(new LevelChangeDTO("1", 2, AT)));

        mockMvc.perform(get("/api/voci/level-changes").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json(
                        "[{\"vociId\":\"1\",\"level\":2,\"changedAt\":\"2026-12-09T12:00:00Z\"}]"));
    }

    @Test
    void getLevelChangesWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/voci/level-changes")).andExpect(status().isUnauthorized());

        verify(vociService, never()).getLevelChanges(any());
    }

    @Test
    void createReturnsCreatedWord() throws Exception {
        when(vociService.create("u1", new VociRequest("danke", "kiitos"))).thenReturn(DANKE);

        mockMvc.perform(post("/api/voci")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\"}"))
                .andExpect(status().isCreated())
                .andExpect(content().json(DANKE_JSON));
    }

    @Test
    void createRejectsBlankOriginal() throws Exception {
        mockMvc.perform(post("/api/voci")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"  \",\"translation\":\"kiitos\"}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).create(any(), any());
    }

    @Test
    void createWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/voci")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\"}"))
                .andExpect(status().isUnauthorized());

        verify(vociService, never()).create(any(), any());
    }

    @Test
    void updateReturnsEditedWord() throws Exception {
        when(vociService.update("u1", "1", new VociRequest("danke", "kiitos")))
                .thenReturn(new VociDTO("1", "danke", "kiitos", 3, AT, List.of(), AT));

        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\"}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"1\",\"original\":\"danke\",\"level\":3}"));
    }

    @Test
    void updatePassesTheExamplesInOrder() throws Exception {
        List<String> examples = List.of("Danke schön!", "Nein, danke.");
        when(vociService.update("u1", "1", new VociRequest("danke", "kiitos", examples)))
                .thenReturn(new VociDTO("1", "danke", "kiitos", 1, AT, examples, AT));

        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\","
                                + "\"examples\":[\"Danke schön!\",\"Nein, danke.\"]}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"examples\":[\"Danke schön!\",\"Nein, danke.\"]}"));
    }

    @Test
    void updateRejectsBlankExample() throws Exception {
        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\",\"examples\":[\" \"]}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsValuesOfOnlyUnicodeSpaces() throws Exception {
        // U+3000 is stripped by String.strip() but not by trim(), which @NotBlank uses
        for (String body : List.of(
                "{\"original\":\"danke\",\"translation\":\"kiitos\",\"examples\":[\"　\"]}",
                "{\"original\":\"　\",\"translation\":\"kiitos\"}")) {
            mockMvc.perform(put("/api/voci/1")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsNullExample() throws Exception {
        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\",\"examples\":[null]}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsTooManyExamples() throws Exception {
        String examples = String.join(",", Collections.nCopies(VociRequest.MAX_EXAMPLES + 1, "\"Danke.\""));
        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\","
                                + "\"examples\":[" + examples + "]}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsBlankTranslation() throws Exception {
        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"\"}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateReturnsNotFoundForUnknownId() throws Exception {
        when(vociService.update("u1", "missing", new VociRequest("danke", "kiitos")))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));

        mockMvc.perform(put("/api/voci/missing")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(put("/api/voci/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\"}"))
                .andExpect(status().isUnauthorized());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void deleteReturnsNoContent() throws Exception {
        mockMvc.perform(delete("/api/voci/1").cookie(loginCookie()))
                .andExpect(status().isNoContent());

        verify(vociService).delete("u1", "1");
    }

    @Test
    void deleteReturnsNotFoundForUnknownId() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND)).when(vociService).delete("u1", "missing");

        mockMvc.perform(delete("/api/voci/missing").cookie(loginCookie()))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(delete("/api/voci/1"))
                .andExpect(status().isUnauthorized());

        verify(vociService, never()).delete(any(), any());
    }

    @Test
    void practiceReturnsTheUpdatedWord() throws Exception {
        when(vociService.practice("u1", "1", PracticeResult.KNOWN))
                .thenReturn(new VociDTO("1", "danke", "kiitos", 2, AT, List.of(), AT));

        mockMvc.perform(post("/api/voci/1/practice")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"KNOWN\"}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"1\",\"level\":2}"));
    }

    @Test
    void practiceRejectsMissingResult() throws Exception {
        mockMvc.perform(post("/api/voci/1/practice")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).practice(any(), any(), any());
    }

    @Test
    void practiceRejectsUnknownResult() throws Exception {
        mockMvc.perform(post("/api/voci/1/practice")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"MAYBE\"}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).practice(any(), any(), any());
    }

    @Test
    void practiceReturnsNotFoundForUnknownId() throws Exception {
        when(vociService.practice("u1", "missing", PracticeResult.RESET))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));

        mockMvc.perform(post("/api/voci/missing/practice")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"RESET\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void practiceWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/voci/1/practice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"KNOWN\"}"))
                .andExpect(status().isUnauthorized());

        verify(vociService, never()).practice(any(), any(), any());
    }
}
