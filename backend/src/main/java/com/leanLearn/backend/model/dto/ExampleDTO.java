package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "An example sentence for one sense of a word; it is not saved")
public record ExampleDTO(
        @Schema(description = "The sentence in the language of the word", example = "Aurinko paistaa.")
        String sentence,
        @Schema(description = "Its English translation", example = "The sun is shining.")
        String translation) {
}
