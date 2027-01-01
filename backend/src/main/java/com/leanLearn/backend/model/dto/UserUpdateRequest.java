package com.leanLearn.backend.model.dto;

import org.jspecify.annotations.Nullable;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "The settings of the logged in user to change; a setting that is missing or null stays as it is")
public record UserUpdateRequest(
        @Schema(description = "Whether the user wants to use features backed by an LLM. When true, words are sent to "
                + "Google Gemini. Optional.", example = "true")
        @Nullable Boolean usesAiFeatures,
        @Schema(description = "Whether practicing on a phone uses focus mode, answering cards by swiping. Optional.",
                example = "true")
        @Nullable Boolean focusMode) {
}
