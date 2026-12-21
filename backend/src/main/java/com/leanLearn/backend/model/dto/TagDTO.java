package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A tag of the logged in user, with how many of their words and phrases have it")
public record TagDTO(
        @Schema(description = "The tag, lowercase", example = "food") String name,
        @Schema(description = "How many words have it", example = "12") long words,
        @Schema(description = "How many phrases have it", example = "3") long phrases) {
}
