package com.leanLearn.backend.model;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "One translation of a word")
public record TranslationDTO(@Schema(example = "house") String text) {

    public static TranslationDTO from(Translation translation) {
        return new TranslationDTO(translation.getText());
    }
}
