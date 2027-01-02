package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "A GitHub issue to create. The repository is public, so leave out personal data.")
public record IssueRequest(
        @Schema(example = "Search ignores capital letters") @NotBlank @Size(max = 256) String title,
        @Schema(description = "Markdown, may be empty") @NotNull @Size(max = 10000) String body) {
}
