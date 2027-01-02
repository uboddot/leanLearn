package com.leanLearn.backend.model.dto;

import java.time.Instant;

import org.jspecify.annotations.Nullable;

import com.leanLearn.backend.model.FeedbackStatus;
import com.leanLearn.backend.model.FeedbackType;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A feedback as the admin sees it")
public record FeedbackDTO(
        String id,
        FeedbackType type,
        String message,
        @Schema(description = "The user who sent it, or null for a visitor or a deleted user", nullable = true)
        @Nullable String username,
        @Schema(description = "How to reach a visitor, or null", nullable = true)
        @Nullable String contact,
        FeedbackStatus status,
        @Schema(description = "The linked GitHub issue, or null", example = "42", nullable = true)
        @Nullable Integer issueNumber,
        @Schema(description = "The page of the linked issue, or null", nullable = true,
                example = "https://github.com/uboddot/leanLearn/issues/42")
        @Nullable String issueUrl,
        Instant createdAt) {
}
