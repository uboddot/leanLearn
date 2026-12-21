package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Facts for learners about a Finnish verb; each one is null if it could not be found")
public record VerbInfoDTO(
        @Schema(description = "Kotus conjugation type (52–78)", example = "64", nullable = true)
        @Nullable Integer kotusType,
        @Schema(description = "Verb group (1–6) as taught in textbooks; null for types that fit no single group, "
                + "e.g. 68 (tupakoida)", example = "2", nullable = true)
        @Nullable Integer group,
        @Schema(description = "Present (weak-grade) stem: the first person singular without its final n",
                example = "syö", nullable = true)
        @Nullable String stem,
        @Schema(description = "Active past participle", example = "syönyt", nullable = true)
        @Nullable String pastParticiple) {
}
