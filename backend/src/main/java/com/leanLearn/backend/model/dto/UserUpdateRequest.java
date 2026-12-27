package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

@Schema(description = "The settings of the logged in user to change")
public record UserUpdateRequest(
        @Schema(description = "Whether the user wants to use features backed by an LLM. When true, words are sent to "
                + "Google Gemini.", example = "true")
        @NotNull Boolean usesAiFeatures) {
}
