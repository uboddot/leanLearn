package com.leanLearn.backend.model;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "A new vocabulary word")
public record CreateVociRequest(
        @Schema(description = "The word to learn", example = "danke")
        @NotBlank @Size(max = 255) String original,
        @Schema(description = "Its translation", example = "kiitos")
        @NotBlank @Size(max = 255) String translation) {
}
