package com.leanLearn.backend.model;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "One translation of a word")
public record TranslationRequest(
        @Schema(description = "The translation", example = "house")
        @NotBlank @Size(max = 255) String text) {

    /** Strips the text before it is validated, see {@link VociRequest}. A null text stays null. */
    public TranslationRequest {
        text = text == null ? null : text.strip();
    }

    public Translation toTranslation() {
        return new Translation(text);
    }
}
