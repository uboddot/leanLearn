package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "One part of speech of a looked up word, resolved to its dictionary form")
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
        @Schema(description = "Pronunciation of the lemma in IPA, or null", example = "/ˈtɑlo/", nullable = true)
        @Nullable String ipa,
        @Schema(description = "Meanings of the lemma in English, in the dictionary's order")
        List<SenseDTO> glosses,
        @Schema(description = "Grammar of the lemma for this part of speech; null if unknown or the forms could not "
                + "be loaded", nullable = true)
        @Nullable GrammarDTO grammar) {
}
