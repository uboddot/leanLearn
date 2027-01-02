package com.leanLearn.backend.controller;

import java.security.Principal;

import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.model.dto.FeedbackRequest;
import com.leanLearn.backend.services.FeedbackService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/feedback")
@Tag(name = "Feedback", description = "Bug reports, ideas and other feedback from visitors and users")
public class FeedbackController {

    private final FeedbackService feedbackService;

    public FeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    /** Takes a {@link Principal}, which is null for visitors; the authentication principal would be a made up name. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Send feedback", description = "Needs no login. With one, the username is stored with the "
            + "feedback.")
    @ApiResponse(responseCode = "201", description = "Feedback saved", content = @Content)
    @ApiResponse(responseCode = "400", description = "Missing type, or the message is blank or too long",
            content = @Content)
    public void send(@Parameter(hidden = true) @Nullable Principal user, @Valid @RequestBody FeedbackRequest request) {
        feedbackService.send(user == null ? null : user.getName(), request);
    }
}
