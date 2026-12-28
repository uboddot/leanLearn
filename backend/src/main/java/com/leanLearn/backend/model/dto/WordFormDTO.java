package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "One inflected form of a word")
public record WordFormDTO(
        @Schema(description = "The inflected form; may consist of several words", example = "taloon")
        String form,
        @Schema(description = "Grammatical tags as used by Wiktionary, sorted alphabetically",
                example = "[\"illative\", \"singular\"]")
        List<String> tags) {
}
