package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

/**
 * The grammar of a Finnish word as a dictionary shows it: for a verb its group, stem and past participle, for a
 * noun or adjective three key cases. Used in lookups, and in words to save and saved words.
 */
@Schema(description = "Grammar of a Finnish word; every field is null if unknown or not used for its part of speech")
public record GrammarDTO(
        @Schema(description = "Kotus inflection type (1–99)", example = "1", nullable = true)
        @Min(1) @Max(99) @Nullable Integer kotusType,
        @Schema(description = "Verb group (1–6) as taught in textbooks", example = "3", nullable = true)
        @Min(1) @Max(6) @Nullable Integer verbGroup,
        @Schema(description = "Present stem of a verb", example = "tule", nullable = true)
        @Size(max = GrammarDTO.MAX_FORM_LENGTH) @Nullable String stem,
        @Schema(description = "Active past participle of a verb", example = "tullut", nullable = true)
        @Size(max = GrammarDTO.MAX_FORM_LENGTH) @Nullable String pastParticiple,
        @Schema(description = "Genitive singular", example = "talon", nullable = true)
        @Size(max = GrammarDTO.MAX_FORM_LENGTH) @Nullable String genitive,
        @Schema(description = "Partitive singular", example = "taloa", nullable = true)
        @Size(max = GrammarDTO.MAX_FORM_LENGTH) @Nullable String partitive,
        @Schema(description = "Partitive plural", example = "taloja", nullable = true)
        @Size(max = GrammarDTO.MAX_FORM_LENGTH) @Nullable String pluralPartitive) {

    /** column size of the forms in voci */
    public static final int MAX_FORM_LENGTH = 100;

    /** Strips the forms; a blank one is unknown. */
    public GrammarDTO {
        stem = clean(stem);
        pastParticiple = clean(pastParticiple);
        genitive = clean(genitive);
        partitive = clean(partitive);
        pluralPartitive = clean(pluralPartitive);
    }

    private static @Nullable String clean(@Nullable String form) {
        return form == null || form.isBlank() ? null : form.strip();
    }

    /** Whether nothing is known, so the grammar can be left out. */
    public boolean knowsNothing() {
        return kotusType == null && verbGroup == null && stem == null && pastParticiple == null && genitive == null
                && partitive == null && pluralPartitive == null;
    }

    /** this grammar, or null if nothing is known */
    public @Nullable GrammarDTO orNull() {
        return knowsNothing() ? null : this;
    }
}
