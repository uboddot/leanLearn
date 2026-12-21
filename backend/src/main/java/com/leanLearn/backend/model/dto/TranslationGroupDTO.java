package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "One sense of a word with its translations into another language")
public record TranslationGroupDTO(
        @Schema(description = "Part of speech as used by Wiktionary", example = "noun")
        String pos,
        @Schema(description = "The sense the translations are for, in the word's language, or null",
                example = "human abode", nullable = true)
        @Nullable String sense,
        @Schema(description = "The translations, without duplicates", example = "[\"talo\"]")
        List<String> words) {
}
