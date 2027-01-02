package com.leanLearn.backend.model.dto;

import org.jspecify.annotations.Nullable;

import com.leanLearn.backend.model.FeedbackType;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "A bug report, idea or other feedback")
public record FeedbackRequest(
        @NotNull FeedbackType type,
        @Schema(example = "The search finds nothing for words with a capital letter.")
        @NotBlank @Size(max = 2000) String message,
        @Schema(description = "How to reach the sender, optional. Ignored for logged in users, whose username is "
                + "known.", example = "anna@example.com", nullable = true)
        @Size(max = 255) @Nullable String contact) {
}
