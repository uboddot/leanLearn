package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "One meaning of a dictionary entry, split for a vocabulary card")
public record SenseDTO(
        @Schema(description = "The meaning without its qualifier, short enough to learn", example = "house")
        String text,
        @Schema(description = "The bracketed or trailing qualifier of the meaning, or null",
                example = "building meant to serve as a human abode", nullable = true)
        @Nullable String note,
        @Schema(description = "Usage labels from a fixed list, e.g. colloquial or transitive; may be empty",
                example = "[\"informal\"]")
        List<String> labels) {
}
