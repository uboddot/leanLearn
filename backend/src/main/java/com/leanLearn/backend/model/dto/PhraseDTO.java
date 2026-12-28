package com.leanLearn.backend.model.dto;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;

import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.model.entity.Phrase;

@Schema(description = "A phrase of the logged in user: a sentence with its translation, or a scene of several lines "
        + "with speakers, practised as one unit")
public record PhraseDTO(
        String id,
        @Schema(description = "The title of a scene, or null", example = "At the café", nullable = true)
        String title,
        @ArraySchema(arraySchema = @Schema(description = "The lines in the order they are said; one for a plain "
                + "phrase. Never empty."))
        List<PhraseLineDTO> lines,
        @Schema(description = "1 = unknown ... 4 = well practiced", minimum = "1", maximum = "4") int level,
        @Schema(description = "When the phrase was last answered in practice, or added") Instant levelChangedAt,
        @Schema(description = "When the phrase was added") Instant createdAt,
        @ArraySchema(schema = @Schema(example = "food"),
                arraySchema = @Schema(description = "Tags in alphabetical order, may be empty"))
        List<String> tags) {

    public static PhraseDTO from(Phrase phrase) {
        return new PhraseDTO(phrase.getId(), phrase.getTitle(),
                phrase.getLines().stream().map(PhraseLineDTO::from).toList(), phrase.getLevel(),
                phrase.getLevelChangedAt(), phrase.getCreatedAt(), Tags.names(phrase.getTags()));
    }
}
