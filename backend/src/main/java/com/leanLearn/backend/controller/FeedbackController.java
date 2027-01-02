package com.leanLearn.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.dto.FeedbackRequest;
import com.leanLearn.backend.model.dto.SharedFeedbackDTO;
import com.leanLearn.backend.services.FeedbackService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/feedback")
@Tag(name = "Feedback", description = "Bug reports, ideas and other feedback from users, which all users can "
        + "read and vote for")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class FeedbackController {

    private final FeedbackService feedbackService;

    public FeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Send feedback", description = "All users can read the message, but only the admin "
            + "sees who sent it")
    @ApiResponse(responseCode = "201", description = "Feedback saved", content = @Content)
    @ApiResponse(responseCode = "400", description = "Missing type, or the message is blank or too long",
            content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public void send(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Valid @RequestBody FeedbackRequest request) {
        feedbackService.send(userId, request);
    }

    @GetMapping
    @Operation(summary = "Get the feedback of all users", description = "Newest first, without who sent it; only the "
            + "logged in user's own is marked")
    @ApiResponse(responseCode = "200", description = "List of feedback")
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public List<SharedFeedbackDTO> getAll(@Parameter(hidden = true) @AuthenticationPrincipal String userId) {
        return feedbackService.getShared(userId);
    }

    @PutMapping("/{id}/vote")
    @Operation(summary = "Give a thumbs up", description = "One per user; a second one changes nothing")
    @ApiResponse(responseCode = "200", description = "The feedback with its votes")
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "No such feedback", content = @Content)
    public SharedFeedbackDTO vote(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @PathVariable String id) {
        return feedbackService.setVote(userId, id, true);
    }

    @DeleteMapping("/{id}/vote")
    @Operation(summary = "Take the thumbs up back", description = "Changes nothing if there is none")
    @ApiResponse(responseCode = "200", description = "The feedback with its votes")
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "No such feedback", content = @Content)
    public SharedFeedbackDTO unvote(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @PathVariable String id) {
        return feedbackService.setVote(userId, id, false);
    }
}
