package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "The declension or conjugation of a word for one part of speech")
public record WordFormsDTO(
        @Schema(description = "The word whose forms these are", example = "talo")
        String word,
        @Schema(description = "Part of speech", example = "noun")
        String pos,
        @Schema(description = "The forms of the declension or conjugation table")
        List<WordFormDTO> forms,
        @Schema(description = "Group, stem and past participle; only for Finnish verbs, null otherwise",
                nullable = true)
        @Nullable VerbInfoDTO verb) {
}
