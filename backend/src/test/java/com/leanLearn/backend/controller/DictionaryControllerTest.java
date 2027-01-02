package com.leanLearn.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.SecurityConfig;
import com.leanLearn.backend.model.dto.DictionaryEntryDTO;
import com.leanLearn.backend.model.dto.GrammarDTO;
import com.leanLearn.backend.model.dto.SenseDTO;
import com.leanLearn.backend.model.dto.TranslationGroupDTO;
import com.leanLearn.backend.model.dto.UserDTO;
import com.leanLearn.backend.model.dto.VerbInfoDTO;
import com.leanLearn.backend.model.dto.WordFormDTO;
import com.leanLearn.backend.model.dto.WordFormsDTO;
import com.leanLearn.backend.services.AuthService;
import com.leanLearn.backend.services.DictionaryService;
import com.leanLearn.backend.services.JwtService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(DictionaryController.class)
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class DictionaryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private DictionaryService dictionaryService;

    @MockitoBean
    private AuthService authService;

    /** Logs in as u1, who uses AI features unless a test says otherwise. */
    private Cookie loginCookie() {
        when(authService.me("u1")).thenReturn(new UserDTO("u1", "anna", true, true, false));
        return new Cookie(AuthCookie.NAME, jwtService.generate("u1", false));
    }

    @Test
    void lookupGuessesLemmasOnlyForUsersWithAiFeatures() throws Exception {
        Cookie cookie = loginCookie();
        when(authService.me("u1")).thenReturn(new UserDTO("u1", "anna", false, true, false));
        when(dictionaryService.lookup("fi", "hassulta", null)).thenReturn(List.of());

        mockMvc.perform(get("/api/dictionary/fi/hassulta").cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));

        verify(dictionaryService, never()).lookup(any(), any(), eq("u1"));
    }

    @Test
    void lookupReturnsEntries() throws Exception {
        when(dictionaryService.lookup("fi", "taloon", "u1")).thenReturn(List.of(new DictionaryEntryDTO(
                "taloon", "talo", "noun", List.of("illative singular"), "/ˈtɑlo/",
                List.of(new SenseDTO("house", "building", List.of("informal"))),
                new GrammarDTO(1, null, null, null, "talon", "taloa", "taloja"))));

        mockMvc.perform(get("/api/dictionary/fi/taloon").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        [{"word":"taloon","lemma":"talo","pos":"noun","forms":["illative singular"],"ipa":"/ˈtɑlo/",
                        "glosses":[{"text":"house","note":"building","labels":["informal"]}],
                        "grammar":{"kotusType":1,"verbGroup":null,"genitive":"talon","partitive":"taloa",
                        "pluralPartitive":"taloja"}}]
                        """))
                .andExpect(jsonPath("$[0].grammar.empty").doesNotExist()); // helper methods are no JSON fields
    }

    @Test
    void lookupDecodesNonAsciiWords() throws Exception {
        when(dictionaryService.lookup("fi", "menevät", "u1")).thenReturn(List.of());

        mockMvc.perform(get("/api/dictionary/fi/{word}", "menevät").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }

    @Test
    void lookupRejectsInvalidLanguage() throws Exception {
        mockMvc.perform(get("/api/dictionary/FI1/talo").cookie(loginCookie()))
                .andExpect(status().isBadRequest());

        verify(dictionaryService, never()).lookup(any(), any(), any());
    }

    @Test
    void lookupPassesUpstreamErrorOn() throws Exception {
        when(dictionaryService.lookup("fi", "talo", "u1")).thenThrow(new ResponseStatusException(HttpStatus.BAD_GATEWAY));

        mockMvc.perform(get("/api/dictionary/fi/talo").cookie(loginCookie()))
                .andExpect(status().isBadGateway());
    }

    @Test
    void formsReturnsTheInflectionTable() throws Exception {
        when(dictionaryService.forms("fi", "mennä")).thenReturn(List.of(new WordFormsDTO("mennä", "verb",
                List.of(new WordFormDTO("menen", List.of("first-person", "indicative", "present", "singular"))),
                new VerbInfoDTO(67, 3, "mene", "mennyt"))));

        mockMvc.perform(get("/api/dictionary/fi/{word}/forms", "mennä").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        [{"word":"mennä","pos":"verb","forms":[
                        {"form":"menen","tags":["first-person","indicative","present","singular"]}],
                        "verb":{"kotusType":67,"group":3,"stem":"mene","pastParticiple":"mennyt"}}]
                        """));
    }

    @Test
    void formsRejectsInvalidLanguage() throws Exception {
        mockMvc.perform(get("/api/dictionary/FI1/talo/forms").cookie(loginCookie()))
                .andExpect(status().isBadRequest());

        verify(dictionaryService, never()).forms(any(), any());
    }

    @Test
    void formsWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/dictionary/fi/talo/forms")).andExpect(status().isUnauthorized());

        verify(dictionaryService, never()).forms(any(), any());
    }

    @Test
    void translationsReturnsGroups() throws Exception {
        when(dictionaryService.translations("en", "fi", "house")).thenReturn(List.of(
                new TranslationGroupDTO("noun", "human abode", List.of("talo")),
                new TranslationGroupDTO("noun", "home for animal", List.of("koppi", "navetta"))));

        mockMvc.perform(get("/api/dictionary/en/{word}/translations/fi", " house ").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        [{"pos":"noun","sense":"human abode","words":["talo"]},
                        {"pos":"noun","sense":"home for animal","words":["koppi","navetta"]}]
                        """));
    }

    @Test
    void translationsDecodeNonAsciiWords() throws Exception {
        when(dictionaryService.translations("en", "fi", "café")).thenReturn(List.of());

        mockMvc.perform(get("/api/dictionary/en/{word}/translations/fi", "café").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }

    @Test
    void translationsRejectInvalidLanguages() throws Exception {
        mockMvc.perform(get("/api/dictionary/EN/house/translations/fi").cookie(loginCookie()))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/dictionary/en/house/translations/finnish").cookie(loginCookie()))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/dictionary/en/house/translations/sv").cookie(loginCookie()))
                .andExpect(status().isBadRequest()); // only into Finnish

        verify(dictionaryService, never()).translations(any(), any(), any());
    }

    @Test
    void translationsPassUpstreamErrorOn() throws Exception {
        when(dictionaryService.translations("en", "fi", "house"))
                .thenThrow(new ResponseStatusException(HttpStatus.BAD_GATEWAY));

        mockMvc.perform(get("/api/dictionary/en/house/translations/fi").cookie(loginCookie()))
                .andExpect(status().isBadGateway());
    }

    @Test
    void translationsWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/dictionary/en/house/translations/fi")).andExpect(status().isUnauthorized());

        verify(dictionaryService, never()).translations(any(), any(), any());
    }

    @Test
    void lookupWithoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/dictionary/fi/talo")).andExpect(status().isUnauthorized());

        verify(dictionaryService, never()).lookup(any(), any(), any());
    }
}
