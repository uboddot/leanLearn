package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@Schema(description = "An existing GitHub issue to link")
public record IssueLinkRequest(@Schema(example = "42") @NotNull @Positive Integer number) {
}
