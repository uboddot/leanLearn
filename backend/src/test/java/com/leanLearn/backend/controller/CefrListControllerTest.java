package com.leanLearn.backend.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.SecurityConfig;
import com.leanLearn.backend.model.CefrLevelDTO;
import com.leanLearn.backend.model.CefrWordDTO;
import com.leanLearn.backend.model.GrammarDTO;
import com.leanLearn.backend.model.TranslationDTO;
import com.leanLearn.backend.services.CefrWordService;
import com.leanLearn.backend.services.JwtService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(CefrListController.class)
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class CefrListControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private CefrWordService cefrWordService;

    private Cookie loginCookie() {
        return new Cookie(AuthCookie.NAME, jwtService.generate("u1"));
    }

    @Test
    void levelsReturnsTheLevelsWithTheirCounts() throws Exception {
        when(cefrWordService.levels()).thenReturn(List.of(new CefrLevelDTO("A1", 1029), new CefrLevelDTO("A2", 1176)));

        mockMvc.perform(get("/api/cefr-lists").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("[{\"level\":\"A1\",\"count\":1029},{\"level\":\"A2\",\"count\":1176}]",
                        true));
    }

    @Test
    void wordsReturnsTheListOfTheLevel() throws Exception {
        when(cefrWordService.words("A1")).thenReturn(List.of(
                new CefrWordDTO("w0", "iso", "adj", "/ˈiso/",
                        new GrammarDTO(38, null, null, null, "ison", "isoa", "isoja"),
                        List.of(new TranslationDTO("big"), new TranslationDTO("large")))));

        mockMvc.perform(get("/api/cefr-lists/A1").cookie(loginCookie()))
                .andExpect(status().isOk())
                .andExpect(content().json("[{\"id\":\"w0\",\"original\":\"iso\",\"pos\":\"adj\",\"ipa\":\"/ˈiso/\","
                        + "\"grammar\":{\"kotusType\":38,\"verbGroup\":null,\"stem\":null,\"pastParticiple\":null,"
                        + "\"genitive\":\"ison\",\"partitive\":\"isoa\",\"pluralPartitive\":\"isoja\"},"
                        + "\"translations\":["
                        + "{\"text\":\"big\",\"note\":null,\"labels\":[]},"
                        + "{\"text\":\"large\",\"note\":null,\"labels\":[]}]}]", true));
    }

    @Test
    void theListsNeedALogin() throws Exception {
        mockMvc.perform(get("/api/cefr-lists")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/cefr-lists/A1")).andExpect(status().isUnauthorized());
    }
}
