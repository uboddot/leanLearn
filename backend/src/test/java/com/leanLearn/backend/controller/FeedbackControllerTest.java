package com.leanLearn.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.SecurityConfig;
import com.leanLearn.backend.model.FeedbackStatus;
import com.leanLearn.backend.model.FeedbackType;
import com.leanLearn.backend.model.dto.FeedbackDTO;
import com.leanLearn.backend.model.dto.FeedbackRequest;
import com.leanLearn.backend.model.dto.IssueRequest;
import com.leanLearn.backend.model.dto.SharedFeedbackDTO;
import com.leanLearn.backend.services.FeedbackService;
import com.leanLearn.backend.services.JwtService;

import jakarta.servlet.http.Cookie;

@WebMvcTest({FeedbackController.class, AdminFeedbackController.class})
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = "app.jwt.secret=" + AuthControllerTest.SECRET)
class FeedbackControllerTest {

    private static final String ADMIN_PATH = "/api/admin/feedback";
    private static final String BODY = "{\"type\":\"BUG\",\"message\":\"It broke.\"}";
    private static final FeedbackRequest REQUEST = new FeedbackRequest(FeedbackType.BUG, "It broke.");
    private static final FeedbackDTO FEEDBACK = new FeedbackDTO("f1", FeedbackType.BUG, "It broke.", "anna",
            FeedbackStatus.OPEN, 42, "url/42", 3, Instant.EPOCH);
    private static final SharedFeedbackDTO SHARED = new SharedFeedbackDTO("f1", FeedbackType.BUG, "It broke.", false,
            FeedbackStatus.OPEN, null, null, 1, true, Instant.EPOCH);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private FeedbackService feedbackService;

    private Cookie cookie(boolean admin) {
        return new Cookie(AuthCookie.NAME, jwtService.generate("u1", admin));
    }

    private MockHttpServletRequestBuilder asAdmin(MockHttpServletRequestBuilder request, String json) {
        return request.cookie(cookie(true)).contentType(MediaType.APPLICATION_JSON).content(json);
    }

    @Test
    void aVisitorCannotSendFeedback() throws Exception {
        mockMvc.perform(post("/api/feedback").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized());
        verify(feedbackService, never()).send(any(), any());
    }

    @Test
    void aUserSendsFeedbackWithTheirId() throws Exception {
        mockMvc.perform(post("/api/feedback").cookie(cookie(false)).contentType(MediaType.APPLICATION_JSON)
                .content(BODY)).andExpect(status().isCreated());
        verify(feedbackService).send("u1", REQUEST);
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"type\":\"BUG\",\"message\":\" \"}", "{\"message\":\"x\"}",
        "{\"type\":\"NOPE\",\"message\":\"x\"}"})
    void rejectsInvalidFeedback(String body) throws Exception {
        mockMvc.perform(post("/api/feedback").cookie(cookie(false)).contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isBadRequest());
        verify(feedbackService, never()).send(any(), any());
    }

    @Test
    void rejectsATooLongMessage() throws Exception {
        mockMvc.perform(post("/api/feedback").cookie(cookie(false)).contentType(MediaType.APPLICATION_JSON)
                .content(BODY.replace("It broke.", "x".repeat(2001)))).andExpect(status().isBadRequest());
    }

    @Test
    void usersReadFeedbackWithoutNames() throws Exception {
        when(feedbackService.getShared("u1")).thenReturn(List.of(SHARED));

        mockMvc.perform(get("/api/feedback").cookie(cookie(false))).andExpect(status().isOk())
                .andExpect(content().json("[{\"id\":\"f1\",\"mine\":false,\"votes\":1,\"voted\":true}]"))
                .andExpect(jsonPath("$[0].username").doesNotExist());
    }

    @Test
    void usersVote() throws Exception {
        when(feedbackService.setVote("u1", "f1", true)).thenReturn(SHARED);
        when(feedbackService.setVote("u1", "f1", false)).thenReturn(SHARED);

        mockMvc.perform(put("/api/feedback/f1/vote").cookie(cookie(false))).andExpect(status().isOk());
        mockMvc.perform(delete("/api/feedback/f1/vote").cookie(cookie(false))).andExpect(status().isOk());
        verify(feedbackService).setVote("u1", "f1", true);
        verify(feedbackService).setVote("u1", "f1", false);
    }

    @Test
    void visitorsNeitherReadNorVote() throws Exception {
        mockMvc.perform(get("/api/feedback")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/feedback/f1/vote")).andExpect(status().isUnauthorized());
        verify(feedbackService, never()).getShared(any());
    }

    @Test
    void adminEndpointsNeedTheAdmin() throws Exception {
        mockMvc.perform(get(ADMIN_PATH)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(ADMIN_PATH).cookie(cookie(false))).andExpect(status().isForbidden());
        mockMvc.perform(delete(ADMIN_PATH + "/f1").cookie(cookie(false))).andExpect(status().isForbidden());
        verify(feedbackService, never()).getAll();
        verify(feedbackService, never()).delete(any());
    }

    @Test
    void theAdminListsFeedback() throws Exception {
        when(feedbackService.getAll()).thenReturn(List.of(FEEDBACK));

        mockMvc.perform(get(ADMIN_PATH).cookie(cookie(true))).andExpect(status().isOk())
                .andExpect(content().json("[{\"id\":\"f1\",\"username\":\"anna\","
                        + "\"status\":\"OPEN\",\"issueNumber\":42,\"issueUrl\":\"url/42\"}]"));
    }

    @Test
    void theAdminChangesAndDeletesFeedback() throws Exception {
        when(feedbackService.setStatus("f1", FeedbackStatus.RESOLVED)).thenReturn(FEEDBACK);
        when(feedbackService.linkIssue("f1", 42)).thenReturn(FEEDBACK);
        when(feedbackService.unlinkIssue("f1")).thenReturn(FEEDBACK);
        when(feedbackService.createIssue("f1", new IssueRequest("T", ""))).thenReturn(FEEDBACK);
        String path = ADMIN_PATH + "/f1";

        mockMvc.perform(asAdmin(patch(path), "{\"status\":\"RESOLVED\"}")).andExpect(status().isOk());
        mockMvc.perform(asAdmin(put(path + "/issue"), "{\"number\":42}")).andExpect(status().isOk());
        mockMvc.perform(delete(path + "/issue").cookie(cookie(true))).andExpect(status().isOk());
        mockMvc.perform(asAdmin(post(path + "/issue"), "{\"title\":\"T\",\"body\":\"\"}"))
                .andExpect(status().isCreated()).andExpect(content().json("{\"issueNumber\":42}"));
        mockMvc.perform(delete(path).cookie(cookie(true))).andExpect(status().isNoContent());
        verify(feedbackService).delete("f1");
    }

    @Test
    void rejectsInvalidChanges() throws Exception {
        String path = ADMIN_PATH + "/f1";
        mockMvc.perform(asAdmin(patch(path), "{\"status\":\"NOPE\"}")).andExpect(status().isBadRequest());
        mockMvc.perform(asAdmin(put(path + "/issue"), "{\"number\":0}")).andExpect(status().isBadRequest());
        mockMvc.perform(asAdmin(post(path + "/issue"), "{\"title\":\" \",\"body\":\"\"}"))
                .andExpect(status().isBadRequest());
    }
}
