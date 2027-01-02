package com.leanLearn.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.dto.FeedbackDTO;
import com.leanLearn.backend.model.dto.FeedbackStatusRequest;
import com.leanLearn.backend.model.dto.IssueLinkRequest;
import com.leanLearn.backend.model.dto.IssueRequest;
import com.leanLearn.backend.services.FeedbackService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

/** Only for the admin: SecurityConfig guards everything below {@code /api/admin}. */
@RestController
@RequestMapping("/api/admin/feedback")
@Tag(name = "Admin feedback", description = "Work through the feedback and link it to GitHub issues. Only for the "
        + "admin account.")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
@ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
@ApiResponse(responseCode = "403", description = "Not the admin", content = @Content)
public class AdminFeedbackController {

    private final FeedbackService feedbackService;

    public AdminFeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @GetMapping
    @Operation(summary = "Get all feedback", description = "Newest first, with any status")
    @ApiResponse(responseCode = "200", description = "List of feedback")
    public List<FeedbackDTO> getAll() {
        return feedbackService.getAll();
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Change the status", description = "Any status can follow any other, e.g. to reopen")
    @ApiResponse(responseCode = "200", description = "The changed feedback")
    @ApiResponse(responseCode = "400", description = "Missing or unknown status", content = @Content)
    @ApiResponse(responseCode = "404", description = "No such feedback", content = @Content)
    public FeedbackDTO setStatus(@PathVariable String id, @Valid @RequestBody FeedbackStatusRequest request) {
        return feedbackService.setStatus(id, request.status());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete feedback", description = "A linked GitHub issue stays")
    @ApiResponse(responseCode = "204", description = "Deleted")
    @ApiResponse(responseCode = "404", description = "No such feedback", content = @Content)
    public void delete(@PathVariable String id) {
        feedbackService.delete(id);
    }

    @PutMapping("/{id}/issue")
    @Operation(summary = "Link an existing GitHub issue", description = "Replaces the link there was. Does not check "
            + "that the issue exists.")
    @ApiResponse(responseCode = "200", description = "The changed feedback")
    @ApiResponse(responseCode = "400", description = "The number is missing or not positive", content = @Content)
    @ApiResponse(responseCode = "404", description = "No such feedback", content = @Content)
    public FeedbackDTO linkIssue(@PathVariable String id, @Valid @RequestBody IssueLinkRequest request) {
        return feedbackService.linkIssue(id, request.number());
    }

    @DeleteMapping("/{id}/issue")
    @Operation(summary = "Unlink the GitHub issue", description = "The issue itself stays")
    @ApiResponse(responseCode = "200", description = "The changed feedback")
    @ApiResponse(responseCode = "404", description = "No such feedback", content = @Content)
    public FeedbackDTO unlinkIssue(@PathVariable String id) {
        return feedbackService.unlinkIssue(id);
    }

    @PostMapping("/{id}/issue")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a GitHub issue", description = "Creates the issue in the public repository and links "
            + "it. Bugs and feature ideas get a label.")
    @ApiResponse(responseCode = "201", description = "Issue created, the changed feedback")
    @ApiResponse(responseCode = "400", description = "The title is blank, or title or body is too long",
            content = @Content)
    @ApiResponse(responseCode = "404", description = "No such feedback", content = @Content)
    @ApiResponse(responseCode = "409", description = "An issue is linked already", content = @Content)
    @ApiResponse(responseCode = "502", description = "GitHub did not create the issue", content = @Content)
    @ApiResponse(responseCode = "503", description = "No GitHub token is configured", content = @Content)
    public FeedbackDTO createIssue(@PathVariable String id, @Valid @RequestBody IssueRequest request) {
        return feedbackService.createIssue(id, request);
    }
}
