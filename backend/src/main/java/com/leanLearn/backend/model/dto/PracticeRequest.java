package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

import com.leanLearn.backend.model.PracticeResult;

@Schema(description = "The answer for a practiced word or phrase")
public record PracticeRequest(
        @Schema(description = "KNOWN moves it up one level, STAY keeps it, RESET puts it back to level 1",
                example = "KNOWN")
        @NotNull PracticeResult result) {
}
