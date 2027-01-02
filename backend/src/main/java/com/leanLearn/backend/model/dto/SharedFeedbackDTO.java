package com.leanLearn.backend.model.dto;

import java.time.Instant;

import org.jspecify.annotations.Nullable;

import com.leanLearn.backend.model.FeedbackStatus;
import com.leanLearn.backend.model.FeedbackType;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A feedback as all users see it: without the name of who sent it")
public record SharedFeedbackDTO(
        String id,
        FeedbackType type,
        String message,
        @Schema(description = "Whether the logged in user sent it") boolean mine,
        FeedbackStatus status,
        @Schema(description = "The linked GitHub issue, or null", example = "42", nullable = true)
        @Nullable Integer issueNumber,
        @Schema(description = "The page of the linked issue, or null", nullable = true,
                example = "https://github.com/uboddot/leanLearn/issues/42")
        @Nullable String issueUrl,
        @Schema(description = "How many users gave it a thumbs up", example = "3") int votes,
        @Schema(description = "Whether the logged in user gave it a thumbs up") boolean voted,
        Instant createdAt) {
}
