package com.leanLearn.backend.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "One meaning of a looked up word, resolved to its dictionary form")
public record DictionaryEntryDTO(
        @Schema(description = "The word as it was looked up", example = "taloon")
        String word,
        @Schema(description = "The dictionary form (lemma) of the word", example = "talo")
        String lemma,
        @Schema(description = "Part of speech of the lemma", example = "noun")
        String pos,
        @Schema(description = "Which inflected forms of the lemma the word is; empty if the word is the lemma itself",
                example = "[\"illative singular\"]")
        List<String> forms,
        @Schema(description = "Meanings of the lemma in English", example = "[\"house\", \"building\"]")
        List<String> glosses) {
}
