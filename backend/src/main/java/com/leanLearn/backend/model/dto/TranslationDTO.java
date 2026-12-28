package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

import com.leanLearn.backend.model.entity.Translation;
import org.jspecify.annotations.Nullable;

@Schema(description = "One translation of a word")
public record TranslationDTO(
        @Schema(example = "house") String text,
        @Schema(description = "Its qualifier, or null", example = "building", nullable = true) @Nullable String note,
        @Schema(description = "Usage labels, e.g. colloquial; may be empty", example = "[\"informal\"]")
        List<String> labels) {

    /** a translation without note and labels */
    public TranslationDTO(String text) {
        this(text, null, List.of());
    }

    public static TranslationDTO from(Translation translation) {
        return new TranslationDTO(translation.getText(), translation.getNote(), List.copyOf(translation.getLabels()));
    }
}
