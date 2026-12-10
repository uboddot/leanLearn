package com.leanLearn.backend.model;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A vocabulary word of the logged in user")
public record VociDTO(
        String id,
        String original,
        String translation,
        @Schema(description = "1 = unknown ... 4 = well practiced", minimum = "1", maximum = "4") int level,
        @Schema(description = "When the level was last set") Instant levelChangedAt,
        @Schema(description = "Example sentences in their order, may be empty") List<String> examples,
        @Schema(description = "When the word was added") Instant createdAt) {

    public static VociDTO from(Voci voci) {
        return new VociDTO(voci.getId(), voci.getOriginal(), voci.getTranslation(), voci.getLevel(),
                voci.getLevelChangedAt(), List.copyOf(voci.getExamples()), voci.getCreatedAt());
    }
}
