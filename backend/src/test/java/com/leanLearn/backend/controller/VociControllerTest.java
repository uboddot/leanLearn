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
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.SecurityConfig;
import com.leanLearn.backend.model.dto.GrammarDTO;
import com.leanLearn.backend.model.dto.LevelChangeDTO;
import com.leanLearn.backend.model.dto.SplitDTO;
import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.dto.TranslationDTO;
import com.leanLearn.backend.model.dto.TranslationRequest;
import com.leanLearn.backend.model.dto.VociDTO;
import com.leanLearn.backend.model.dto.VociRequest;
import com.leanLearn.backend.services.JwtService;
import com.leanLearn.backend.services.VociService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(VociController.class)
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class VociControllerTest {

    private static final Instant AT = Instant.parse("2026-12-09T12:00:00Z");
    private static final List<TranslationDTO> KIITOS = List.of(new TranslationDTO("kiitos"));
    private static final VociDTO DANKE =
            new VociDTO("1", "danke", null, null, null, KIITOS, 0, 1, AT, List.of(), AT, List.of());
    private static final String KIITOS_JSON = "\"translations\":[{\"text\":\"kiitos\"}]";
    private static final String DANKE_JSON = "{\"id\":\"1\",\"original\":\"danke\",\"pos\":null," + KIITOS_JSON + ","
            + "\"level\":1,\"levelChangedAt\":\"2026-12-09T12:00:00Z\",\"examples\":[],"
            + "\"createdAt\":\"2026-12-09T12:00:00Z\"}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private VociService vociService;

    private Cookie loginCookie() {
        return new Cookie(AuthCookie.NAME, jwtService.generate("u1", false));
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
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + "}"))
                .andExpect(status().isCreated())
                .andExpect(content().json(DANKE_JSON));
    }

    @Test
    void createRejectsBlankOriginal() throws Exception {
        mockMvc.perform(post("/api/voci")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"  \"," + KIITOS_JSON + "}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).create(any(), any());
    }

    @Test
    void createWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/voci")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + "}"))
                .andExpect(status().isUnauthorized());

        verify(vociService, never()).create(any(), any());
    }

    @Test
    void updateReturnsEditedWord() throws Exception {
        when(vociService.update("u1", "1", new VociRequest("danke", "kiitos")))
                .thenReturn(new VociDTO("1", "danke", null, null, null, KIITOS, 0, 3, AT, List.of(), AT, List.of()));

        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + "}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"1\",\"original\":\"danke\",\"level\":3}"));
    }

    @Test
    void updatePassesTheExamplesInOrder() throws Exception {
        List<String> examples = List.of("Danke schön!", "Nein, danke.");
        when(vociService.update("u1", "1",
                new VociRequest("danke", null, List.of(new TranslationRequest("kiitos")), examples)))
                .thenReturn(new VociDTO("1", "danke", null, null, null, KIITOS, 0, 1, AT, examples, AT, List.of()));

        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + ","
                                + "\"examples\":[\"Danke schön!\",\"Nein, danke.\"]}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"examples\":[\"Danke schön!\",\"Nein, danke.\"]}"));
    }

    @Test
    void updateRejectsBlankExample() throws Exception {
        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + ",\"examples\":[\" \"]}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsValuesOfOnlyUnicodeSpaces() throws Exception {
        // U+3000 is stripped by String.strip() but not by trim(), which @NotBlank uses
        for (String body : List.of(
                "{\"original\":\"danke\"," + KIITOS_JSON + ",\"examples\":[\"　\"]}",
                "{\"original\":\"　\"," + KIITOS_JSON + "}")) {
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
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + ",\"examples\":[null]}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsTooManyExamples() throws Exception {
        String examples = String.join(",", Collections.nCopies(VociRequest.MAX_EXAMPLES + 1, "\"Danke.\""));
        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + ","
                                + "\"examples\":[" + examples + "]}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsBlankMissingOrNullTranslation() throws Exception {
        for (String translations : List.of("[{\"text\":\"\"}]", "[{\"text\":\"　\"}]", "[{\"text\":\"kiitos\"},{}]",
                "[null]")) {
            mockMvc.perform(put("/api/voci/1")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"original\":\"danke\",\"translations\":" + translations + "}"))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsNoTranslations() throws Exception {
        for (String body : List.of("{\"original\":\"danke\",\"translations\":[]}", "{\"original\":\"danke\"}")) {
            mockMvc.perform(put("/api/voci/1")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsTooManyTranslations() throws Exception {
        String translations = String.join(",",
                Collections.nCopies(VociRequest.MAX_TRANSLATIONS + 1, "{\"text\":\"kiitos\"}"));
        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translations\":[" + translations + "]}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsTooLongPos() throws Exception {
        String pos = "n".repeat(VociRequest.MAX_POS_LENGTH + 1);
        mockMvc.perform(put("/api/voci/1")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"pos\":\"" + pos + "\"," + KIITOS_JSON + "}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void createPassesTheTranslationsInOrderAndThePos() throws Exception {
        VociRequest request = new VociRequest("talo", "noun",
                List.of(new TranslationRequest("house"), new TranslationRequest("building")), List.of());
        VociDTO talo = new VociDTO("2", "talo", "noun", null, null,
                List.of(new TranslationDTO("house"), new TranslationDTO("building")), 0, 1, AT, List.of(), AT, List.of());
        when(vociService.create("u1", request)).thenReturn(talo);

        mockMvc.perform(post("/api/voci")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\" talo\",\"pos\":\" noun \","
                                + "\"translations\":[{\"text\":\"house \"},{\"text\":\"building\"}]}"))
                .andExpect(status().isCreated()) // the stub only matches the stripped request in this order
                .andExpect(content().json("{\"pos\":\"noun\","
                        + "\"translations\":[{\"text\":\"house\"},{\"text\":\"building\"}]}"));
    }

    @Test
    void updateReturnsNotFoundForUnknownId() throws Exception {
        when(vociService.update("u1", "missing", new VociRequest("danke", "kiitos")))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));

        mockMvc.perform(put("/api/voci/missing")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + "}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(put("/api/voci/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\"," + KIITOS_JSON + "}"))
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
                .thenReturn(new VociDTO("1", "danke", null, null, null, KIITOS, 0, 2, AT, List.of(), AT, List.of()));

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

    @Test
    void createPassesIpaGrammarNotesAndLabels() throws Exception {
        GrammarDTO grammar = new GrammarDTO(67, 3, "tule", "tullut", null, null, null);
        VociRequest request = new VociRequest("tulla", "verb",
                List.of(new TranslationRequest("to come", null, List.of("intransitive")),
                        new TranslationRequest("to become", "with elative", List.of("colloquial"))),
                List.of(), "/ˈtulːɑˣ/", grammar);
        VociDTO tulla = new VociDTO("3", "tulla", "verb", "/ˈtulːɑˣ/", grammar,
                List.of(new TranslationDTO("to come", null, List.of("intransitive")),
                        new TranslationDTO("to become", "with elative", List.of("colloquial"))),
                0, 1, AT, List.of(), AT, List.of());
        when(vociService.create("u1", request)).thenReturn(tulla);

        mockMvc.perform(post("/api/voci")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"original":"tulla","pos":"verb","ipa":"/ˈtulːɑˣ/",
                                "grammar":{"kotusType":67,"verbGroup":3,"stem":"tule","pastParticiple":"tullut"},
                                "translations":[{"text":"to come","labels":["intransitive"]},
                                {"text":"to become","note":"with elative","labels":["colloquial"]}]}
                                """))
                .andExpect(status().isCreated())
                .andExpect(content().json("""
                        {"ipa":"/ˈtulːɑˣ/","grammar":{"kotusType":67,"verbGroup":3,"stem":"tule"},
                        "translations":[{"text":"to come","note":null,"labels":["intransitive"]},
                        {"text":"to become","note":"with elative","labels":["colloquial"]}]}
                        """));
    }

    @Test
    void updateRejectsInvalidGrammar() throws Exception {
        for (String grammar : List.of("{\"kotusType\":100}", "{\"kotusType\":0}", "{\"verbGroup\":7}",
                "{\"genitive\":\"" + "n".repeat(GrammarDTO.MAX_FORM_LENGTH + 1) + "\"}")) {
            mockMvc.perform(put("/api/voci/1")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"original\":\"danke\"," + KIITOS_JSON + ",\"grammar\":" + grammar + "}"))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void updateRejectsInvalidIpaNotesAndLabels() throws Exception {
        String tooManyLabels = String.join(",", Collections.nCopies(TranslationRequest.MAX_LABELS + 1, "\"rare\""));
        for (String body : List.of(
                "{\"original\":\"danke\",\"ipa\":\"" + "i".repeat(VociRequest.MAX_IPA_LENGTH + 1) + "\"," + KIITOS_JSON
                        + "}",
                "{\"original\":\"danke\",\"translations\":[{\"text\":\"kiitos\",\"note\":\"" + "n".repeat(256)
                        + "\"}]}",
                "{\"original\":\"danke\",\"translations\":[{\"text\":\"kiitos\",\"labels\":[\"a, b\"]}]}",
                "{\"original\":\"danke\",\"translations\":[{\"text\":\"kiitos\",\"labels\":[\" \"]}]}",
                "{\"original\":\"danke\",\"translations\":[{\"text\":\"kiitos\",\"labels\":[" + tooManyLabels + "]}]}",
                "{\"original\":\"danke\",\"translations\":[{\"text\":\"kiitos\",\"labels\":[\""
                        + "l".repeat(TranslationRequest.MAX_LABEL_LENGTH + 1) + "\"]}]}")) {
            mockMvc.perform(put("/api/voci/1")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void createAndUpdatePassTheNormalisedTagsAndReturnThem() throws Exception {
        VociRequest request = new VociRequest("danke", null, List.of(new TranslationRequest("kiitos")), List.of(),
                null, null, List.of("manners", "work"));
        VociDTO tagged = new VociDTO("1", "danke", null, null, null, KIITOS, 0, 1, AT, List.of(), AT,
                List.of("manners", "work"));
        when(vociService.create("u1", request)).thenReturn(tagged);
        when(vociService.update("u1", "1", request)).thenReturn(tagged);
        String body = "{\"original\":\"danke\"," + KIITOS_JSON + ",\"tags\":[\" Manners \",\"WORK\",\"manners\"]}";

        mockMvc.perform(post("/api/voci").cookie(loginCookie()).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()) // the stubs only match the normalised request
                .andExpect(content().json("{\"tags\":[\"manners\",\"work\"]}"));
        mockMvc.perform(put("/api/voci/1").cookie(loginCookie()).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"tags\":[\"manners\",\"work\"]}"));
    }

    @Test
    void createAndUpdateRejectInvalidTags() throws Exception {
        String eleven = String.join(",", IntStream.range(0, Tags.MAX_TAGS + 1).mapToObj(i -> "\"t" + i + "\"")
                .toList());
        for (String tags : List.of("[" + eleven + "]", "[\" \"]", "[null]", "[\"food, work\"]",
                "[\"" + "t".repeat(Tags.MAX_LENGTH + 1) + "\"]")) {
            String body = "{\"original\":\"danke\"," + KIITOS_JSON + ",\"tags\":" + tags + "}";
            mockMvc.perform(post("/api/voci").cookie(loginCookie()).contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
            mockMvc.perform(put("/api/voci/1").cookie(loginCookie()).contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).create(any(), any());
        verify(vociService, never()).update(any(), any(), any());
    }

    @Test
    void splitReturnsTheWordAndItsNewSense() throws Exception {
        VociDTO created = new VociDTO("2", "danke", null, null, null, List.of(new TranslationDTO("bitte")), 1, 1, AT,
                List.of(), AT, List.of());
        when(vociService.split("u1", "1", List.of(1))).thenReturn(new SplitDTO(DANKE, created));

        mockMvc.perform(post("/api/voci/1/split")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"positions\":[1]}"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"source":{"id":"1","sensePosition":0},
                        "created":{"id":"2","sensePosition":1,"translations":[{"text":"bitte"}]}}
                        """));
    }

    @Test
    void splitRejectsMissingOrInvalidPositions() throws Exception {
        String tooMany = String.join(",", Collections.nCopies(VociRequest.MAX_TRANSLATIONS + 1, "1"));
        for (String body : List.of("{}", "{\"positions\":[]}", "{\"positions\":[-1]}", "{\"positions\":[null]}",
                "{\"positions\":[" + tooMany + "]}")) {
            mockMvc.perform(post("/api/voci/1/split")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).split(any(), any(), any());
    }

    @Test
    void splitNeedsALogin() throws Exception {
        mockMvc.perform(post("/api/voci/1/split")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"positions\":[1]}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void mergeReturnsTheMergedWord() throws Exception {
        when(vociService.merge("u1", "1", "2")).thenReturn(DANKE);

        mockMvc.perform(post("/api/voci/1/merge")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"otherId\":\"2\"}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"1\",\"level\":1}"));
    }

    @Test
    void mergeRejectsAMissingOtherId() throws Exception {
        for (String body : List.of("{}", "{\"otherId\":\" \"}")) {
            mockMvc.perform(post("/api/voci/1/merge")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).merge(any(), any(), any());
    }

    @Test
    void mergeOfAnUnknownWordIsNotFound() throws Exception {
        when(vociService.merge("u1", "1", "9"))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found: 9"));

        mockMvc.perform(post("/api/voci/1/merge")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"otherId\":\"9\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void addExamplePassesTheStrippedSentence() throws Exception {
        when(vociService.addExample("u1", "1", "Danke schön!")).thenReturn(DANKE);

        mockMvc.perform(post("/api/voci/1/examples")
                        .cookie(loginCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sentence\":\"  Danke schön! \"}"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"id\":\"1\"}"));
    }

    @Test
    void addExampleRejectsABlankOrTooLongSentence() throws Exception {
        for (String body : List.of("{}", "{\"sentence\":\"  \"}",
                "{\"sentence\":\"" + "s".repeat(VociRequest.MAX_EXAMPLE_LENGTH + 1) + "\"}")) {
            mockMvc.perform(post("/api/voci/1/examples")
                            .cookie(loginCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        verify(vociService, never()).addExample(any(), any(), any());
    }
}
