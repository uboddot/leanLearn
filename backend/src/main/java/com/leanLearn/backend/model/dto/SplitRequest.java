package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "Which translations of a word move to a new sense")
public record SplitRequest(
        @ArraySchema(arraySchema = @Schema(description = "Positions of the translations that move, from 0 for the "
                + "main one; at least one translation has to stay", example = "[2]"),
                minItems = 1, maxItems = VociRequest.MAX_TRANSLATIONS)
        @NotEmpty @Size(max = VociRequest.MAX_TRANSLATIONS)
        List<@NotNull @Min(0) Integer> positions) {
}
