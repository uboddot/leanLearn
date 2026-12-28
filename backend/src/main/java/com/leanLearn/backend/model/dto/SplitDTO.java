package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A word after a split, and the new sense that took the moved translations")
public record SplitDTO(
        @Schema(description = "The word with the translations that stayed") VociDTO source,
        @Schema(description = "The new sense: same word, part of speech, IPA, grammar and level, no examples")
        VociDTO created) {
}
