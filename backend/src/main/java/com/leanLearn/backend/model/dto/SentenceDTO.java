package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A practice sentence built from the user's words")
public record SentenceDTO(
        @Schema(description = "The sentence in the language of the words", example = "Koira juo vettä.")
        String sentence,
        @Schema(description = "Its English translation", example = "The dog drinks water.")
        String translation,
        @Schema(description = "The user's words the sentence uses, as they are in the word list",
                example = "[\"koira\", \"juoda\", \"vesi\"]")
        List<String> words) {
}
