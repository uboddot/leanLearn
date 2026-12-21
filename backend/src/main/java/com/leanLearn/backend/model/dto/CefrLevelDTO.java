package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A CEFR level that has a word list")
public record CefrLevelDTO(
        @Schema(example = "A1") String level,
        @Schema(description = "How many words its list has", example = "1029") long count) {
}
