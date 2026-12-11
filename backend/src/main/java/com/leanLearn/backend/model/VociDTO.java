package com.leanLearn.backend.model;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A vocabulary word of the logged in user")
public record VociDTO(
        String id,
        String original,
        @Schema(description = "Part of speech, e.g. noun or verb, or null", example = "noun") String pos,
        @ArraySchema(arraySchema = @Schema(description = "Translations in the user's order, the first is the main "
                + "one. Never empty."))
        List<TranslationDTO> translations,
        @Schema(description = "1 = unknown ... 4 = well practiced", minimum = "1", maximum = "4") int level,
        @Schema(description = "When the level was last set") Instant levelChangedAt,
        @Schema(description = "Example sentences in their order, may be empty") List<String> examples,
        @Schema(description = "When the word was added") Instant createdAt) {

    public static VociDTO from(Voci voci) {
        return new VociDTO(voci.getId(), voci.getOriginal(), voci.getPos(),
                voci.getTranslations().stream().map(TranslationDTO::from).toList(), voci.getLevel(),
                voci.getLevelChangedAt(), List.copyOf(voci.getExamples()), voci.getCreatedAt());
    }
}
