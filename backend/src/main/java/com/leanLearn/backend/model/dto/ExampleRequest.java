package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@Schema(description = "The word, one of the user's, that needs an example sentence")
public record ExampleRequest(
        @Schema(description = "Language code of the word", example = "fi")
        @NotNull @Pattern(regexp = "[a-z]{2,3}") String lang,
        @Schema(description = "Id of the word; its other senses are words with the same original")
        @NotBlank @Size(max = 255) String vociId) {
}
