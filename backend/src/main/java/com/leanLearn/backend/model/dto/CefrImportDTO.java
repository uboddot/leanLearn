package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "What an import of CEFR list words did")
public record CefrImportDTO(
        @Schema(description = "How many new words were added at level 1", example = "20") int added,
        @Schema(description = "How many words of the list the user already had were filled in: a missing part of "
                + "speech, "
                + "pronunciation, grammar value or translation, or the level's tag", example = "3") int updated) {
}
