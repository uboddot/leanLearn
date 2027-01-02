package com.leanLearn.backend.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.dto.FeedbackRequest;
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
@Tag(name = "Feedback", description = "Bug reports, ideas and other feedback from users")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class FeedbackController {

    private final FeedbackService feedbackService;

    public FeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Send feedback", description = "The admin sees who sent it")
    @ApiResponse(responseCode = "201", description = "Feedback saved", content = @Content)
    @ApiResponse(responseCode = "400", description = "Missing type, or the message is blank or too long",
            content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public void send(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Valid @RequestBody FeedbackRequest request) {
        feedbackService.send(userId, request);
    }
}
