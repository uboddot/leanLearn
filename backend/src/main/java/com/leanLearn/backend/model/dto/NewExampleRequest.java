package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "An example sentence to add to a word")
public record NewExampleRequest(
        @Schema(description = "The sentence, using the word", example = "Aurinko paistaa.")
        @NotBlank @Size(max = VociRequest.MAX_EXAMPLE_LENGTH) String sentence) {

    public NewExampleRequest {
        sentence = sentence == null ? null : sentence.strip();
    }
}
