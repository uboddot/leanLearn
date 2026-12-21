package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "The sense to merge into a word")
public record MergeRequest(
        @Schema(description = "Id of the other sense, a word with the same original; it is deleted")
        @NotBlank @Size(max = 255) String otherId) {
}
