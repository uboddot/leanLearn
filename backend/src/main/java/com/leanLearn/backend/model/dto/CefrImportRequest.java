package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@Schema(description = "How many words of a CEFR list to add to my words")
public record CefrImportRequest(
        @Schema(description = "How many new words to add, picked at random from those of the list the user does "
                + "not have yet",
                example = "20", minimum = "1", maximum = "" + CefrImportRequest.MAX_COUNT)
        @Min(1) @Max(CefrImportRequest.MAX_COUNT) int count) {

    public static final int MAX_COUNT = 200;
}
