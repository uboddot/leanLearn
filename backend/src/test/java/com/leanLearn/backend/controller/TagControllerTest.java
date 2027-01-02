package com.leanLearn.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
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
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.SecurityConfig;
import com.leanLearn.backend.model.dto.TagDTO;
import com.leanLearn.backend.services.JwtService;
import com.leanLearn.backend.services.TagService;

import jakarta.servlet.http.Cookie;

@WebMvcTest(TagController.class)
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class TagControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private TagService tagService;

    @Test
    void getAllReturnsTheTagsOfTheLoggedInUserWithTheirCounts() throws Exception {
        when(tagService.getAll("u1")).thenReturn(List.of(new TagDTO("food", 5, 1), new TagDTO("work", 0, 2)));

        mockMvc.perform(get("/api/tags").cookie(new Cookie(AuthCookie.NAME, jwtService.generate("u1", false))))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        [{"name":"food","words":5,"phrases":1},{"name":"work","words":0,"phrases":2}]
                        """, JsonCompareMode.STRICT));
    }

    @Test
    void getAllNeedsALogin() throws Exception {
        mockMvc.perform(get("/api/tags")).andExpect(status().isUnauthorized());

        verify(tagService, never()).getAll(any());
    }
}
