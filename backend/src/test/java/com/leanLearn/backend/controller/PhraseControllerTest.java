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
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.SecurityConfig;
import com.leanLearn.backend.model.dto.PhraseDTO;
import com.leanLearn.backend.model.dto.PhraseLineDTO;
import com.leanLearn.backend.model.dto.PhraseLineRequest;
import com.leanLearn.backend.model.dto.PhraseRequest;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.services.JwtService;
import com.leanLearn.backend.services.PhraseService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(PhraseController.class)
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class PhraseControllerTest {

    private static final Instant AT = Instant.parse("2026-12-15T12:00:00Z");
    private static final PhraseDTO KIITOS =
            new PhraseDTO("1", null, List.of(new PhraseLineDTO(null, "Kiitos!", "Thanks!")), 1, AT, AT, List.of());
    private static final String KIITOS_LINES = "\"lines\":[{\"text\":\"Kiitos!\",\"translation\":\"Thanks!\"}]";
    private static final String KIITOS_JSON = "{\"id\":\"1\",\"title\":null,"
            + "\"lines\":[{\"speaker\":null,\"text\":\"Kiitos!\",\"translation\":\"Thanks!\"}],"
            + "\"level\":1,\"levelChangedAt\":\"2026-12-15T12:00:00Z\",\"createdAt\":\"2026-12-15T12:00:00Z\"}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private PhraseService phraseService;

    private Cookie loginCookie() {
        return new Cookie(AuthCookie.NAME, jwtService.generate("u1", false));
    }

    private ResultActions put1(String body) throws Exception {
        return mockMvc.perform(put("/api/phrases/1")
                .cookie(loginCookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    @Test
    void getAllReturnsThePhrasesOfTheLoggedInUser() throws Exception {
        when(phraseService.getAll("u1")).thenReturn(List.of(KIITOS));

        mockMvc.perform(get("/api/phrases").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("[" + KIITOS_JSON + "]"));
    }

    @Test
    void everyEndpointNeedsALogin() throws Exception {
        mockMvc.perform(get("/api/phrases")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/phrases").contentType(MediaType.APPLICATION_JSON).content("{" + KIITOS_LINES + "}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/phrases/1").contentType(MediaType.APPLICATION_JSON).content("{" + KIITOS_LINES + "}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/phrases/1")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/phrases/1/practice").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"KNOWN\"}"))
                .andExpect(status().isUnauthorized());

        verify(phraseService, never()).getAll(any());
        verify(phraseService, never()).create(any(), any());
        verify(phraseService, never()).update(any(), any(), any());
        verify(phraseService, never()).delete(any(), any());
        verify(phraseService, never()).practice(any(), any(), any());
    }

    @Test
    void createPassesTheStrippedPhraseAndReturnsIt() throws Exception {
        when(phraseService.create("u1", new PhraseRequest("Kiitos!", "Thanks!"))).thenReturn(KIITOS);

        mockMvc.perform(post("/api/phrases")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\" \",\"lines\":[{\"speaker\":\"  \",\"text\":\" Kiitos! \","
                                + "\"translation\":\"Thanks! \"}]}"))
                .andExpect(status().isCreated()) // the stub only matches the stripped request
                .andExpect(content().json(KIITOS_JSON));
    }

    @Test
    void createPassesASceneWithItsSpeakersInOrder() throws Exception {
        PhraseRequest request = new PhraseRequest("At the café", List.of(
                new PhraseLineRequest("Liisa", "Mitä saisi olla?", "What would you like?"),
                new PhraseLineRequest("Matti", "Kahvi, kiitos.", "A coffee, please.")));
        PhraseDTO scene = new PhraseDTO("2", "At the café", List.of(
                new PhraseLineDTO("Liisa", "Mitä saisi olla?", "What would you like?"),
                new PhraseLineDTO("Matti", "Kahvi, kiitos.", "A coffee, please.")), 1, AT, AT, List.of());
        when(phraseService.create("u1", request)).thenReturn(scene);

        mockMvc.perform(post("/api/phrases")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"At the café","lines":[
                                {"speaker":"Liisa","text":"Mitä saisi olla?","translation":"What would you like?"},
                                {"speaker":"Matti","text":"Kahvi, kiitos.","translation":"A coffee, please."}]}
                                """))
                .andExpect(status().isCreated())
                .andExpect(content().json("""
                        {"id":"2","title":"At the café","lines":[{"speaker":"Liisa"},{"speaker":"Matti"}]}
                        """));
    }

    @Test
    void createRejectsSpeakersOnOnlySomeLines() throws Exception {
        mockMvc.perform(post("/api/phrases")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lines":[{"speaker":"Liisa","text":"Hei!","translation":"Hi!"},
                                {"speaker":" ","text":"Moi!","translation":"Hi!"}]}
                                """))
                .andExpect(status().isBadRequest());

        verify(phraseService, never()).create(any(), any());
    }

    @Test
    void updateRejectsInvalidLines() throws Exception {
        String line = "{\"text\":\"Hei\",\"translation\":\"Hi\"}";
        String tooMany = String.join(",", Collections.nCopies(PhraseRequest.MAX_LINES + 1, line));
        String tooLong = "t".repeat(PhraseLineRequest.MAX_TEXT_LENGTH + 1);
        for (String body : List.of("{}", "{\"lines\":[]}", "{\"lines\":[null]}", "{\"lines\":[" + tooMany + "]}",
                "{\"lines\":[{\"text\":\" \",\"translation\":\"Hi\"}]}",
                "{\"lines\":[{\"text\":\"　\",\"translation\":\"Hi\"}]}", // U+3000 only, see VociRequest
                "{\"lines\":[{\"text\":\"Hei\"}]}",
                "{\"lines\":[{\"text\":\"" + tooLong + "\",\"translation\":\"Hi\"}]}",
                "{\"lines\":[{\"text\":\"Hei\",\"translation\":\"" + tooLong + "\"}]}",
                "{\"lines\":[{\"speaker\":\"" + "s".repeat(PhraseLineRequest.MAX_SPEAKER_LENGTH + 1)
                        + "\",\"text\":\"Hei\",\"translation\":\"Hi\"}]}",
                "{\"title\":\"" + "t".repeat(PhraseRequest.MAX_TITLE_LENGTH + 1) + "\"," + KIITOS_LINES + "}")) {
            put1(body).andExpect(status().isBadRequest());
        }

        verify(phraseService, never()).update(any(), any(), any());
    }

    @Test
    void createAndUpdatePassTheNormalisedTagsAndReturnThem() throws Exception {
        PhraseRequest request = new PhraseRequest(null, List.of(new PhraseLineRequest("Kiitos!", "Thanks!")),
                List.of("street food", "manners"));
        PhraseDTO tagged = new PhraseDTO("1", null, KIITOS.lines(), 1, AT, AT, List.of("manners", "street food"));
        when(phraseService.create("u1", request)).thenReturn(tagged);
        when(phraseService.update("u1", "1", request)).thenReturn(tagged);
        String body = "{" + KIITOS_LINES + ",\"tags\":[\" Street   FOOD\",\"manners\",\"street food\"]}";

        mockMvc.perform(post("/api/phrases").cookie(loginCookie()).contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated()) // the stubs only match the normalised request
                .andExpect(content().json("{\"tags\":[\"manners\",\"street food\"]}"));
        put1(body)
                .andExpect(status().isOk())
                .andExpect(content().json("{\"tags\":[\"manners\",\"street food\"]}"));
    }

    @Test
    void createAndUpdateRejectInvalidTags() throws Exception {
        String eleven = String.join(",", IntStream.range(0, Tags.MAX_TAGS + 1).mapToObj(i -> "\"t" + i + "\"")
                .toList());
        for (String tags : List.of("[" + eleven + "]", "[\"　\"]", "[null]", "[\"a,b\"]",
                "[\"" + "t".repeat(Tags.MAX_LENGTH + 1) + "\"]")) {
            String body = "{" + KIITOS_LINES + ",\"tags\":" + tags + "}";
            mockMvc.perform(post("/api/phrases").cookie(loginCookie()).contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
            put1(body).andExpect(status().isBadRequest());
        }

        verify(phraseService, never()).create(any(), any());
        verify(phraseService, never()).update(any(), any(), any());
    }

    @Test
    void updateAcceptsTheMostLines() throws Exception {
        String line = "{\"text\":\"Hei\",\"translation\":\"Hi\"}";
        when(phraseService.update(any(), any(), any())).thenReturn(KIITOS);

        put1("{\"lines\":[" + String.join(",", Collections.nCopies(PhraseRequest.MAX_LINES, line)) + "]}")
                .andExpect(status().isOk());
    }

    @Test
    void updateReturnsTheEditedPhrase() throws Exception {
        when(phraseService.update("u1", "1", new PhraseRequest("Kiitos!", "Thanks!"))).thenReturn(KIITOS);

        put1("{" + KIITOS_LINES + "}")
                .andExpect(status().isOk())
                .andExpect(content().json(KIITOS_JSON));
    }

    @Test
    void anotherUsersPhraseIsNotFound() throws Exception {
        when(phraseService.update("u1", "2", new PhraseRequest("Kiitos!", "Thanks!")))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND)).when(phraseService).delete("u1", "2");
        when(phraseService.practice("u1", "2", PracticeResult.KNOWN))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));

        mockMvc.perform(put("/api/phrases/2")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{" + KIITOS_LINES + "}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/phrases/2").cookie(loginCookie())).andExpect(status().isNotFound());
        mockMvc.perform(post("/api/phrases/2/practice")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"KNOWN\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteReturnsNoContent() throws Exception {
        mockMvc.perform(delete("/api/phrases/1").cookie(loginCookie()))
                .andExpect(status().isNoContent());

        verify(phraseService).delete("u1", "1");
    }

    @Test
    void practiceReturnsThePhraseWithItsNewLevel() throws Exception {
        when(phraseService.practice("u1", "1", PracticeResult.KNOWN))
                .thenReturn(new PhraseDTO("1", null, KIITOS.lines(), 2, AT, AT, List.of()));

        mockMvc.perform(post("/api/phrases/1/practice")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"KNOWN\"}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"1\",\"level\":2}"));
    }

    @Test
    void practiceRejectsAMissingOrUnknownResult() throws Exception {
        for (String body : List.of("{}", "{\"result\":\"MAYBE\"}")) {
            mockMvc.perform(post("/api/phrases/1/practice")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        verify(phraseService, never()).practice(any(), any(), any());
    }
}
