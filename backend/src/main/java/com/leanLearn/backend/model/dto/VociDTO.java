package com.leanLearn.backend.model.dto;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;

import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.model.entity.Voci;
import org.jspecify.annotations.Nullable;

@Schema(description = "A vocabulary word of the logged in user")
public record VociDTO(
        String id,
        String original,
        @Schema(description = "Part of speech, e.g. noun or verb, or null", example = "noun") @Nullable String pos,
        @Schema(description = "Pronunciation in IPA, or null", example = "/ˈtɑlo/", nullable = true)
        @Nullable String ipa,
        @Schema(description = "Grammar as the dictionary shows it, or null", nullable = true)
        @Nullable GrammarDTO grammar,
        @ArraySchema(arraySchema = @Schema(description = "Translations in the user's order, the first is the main "
                + "one. Never empty."))
        List<TranslationDTO> translations,
        @Schema(description = "The order of this sense among the words with the same original, from 0",
                example = "0") int sensePosition,
        @Schema(description = "1 = unknown ... 4 = well practiced", minimum = "1", maximum = "4") int level,
        @Schema(description = "When the word was last answered in practice, or added") Instant levelChangedAt,
        @Schema(description = "Example sentences in their order, may be empty") List<String> examples,
        @Schema(description = "When the word was added") Instant createdAt,
        @ArraySchema(schema = @Schema(example = "food"),
                arraySchema = @Schema(description = "Tags in alphabetical order, may be empty"))
        List<String> tags) {

    public static VociDTO from(Voci voci) {
        return new VociDTO(voci.getId(), voci.getOriginal(), voci.getPos(), voci.getIpa(),
                voci.getGrammar() == null ? null : voci.getGrammar().toDTO(),
                voci.getTranslations().stream().map(TranslationDTO::from).toList(), voci.getSensePosition(),
                voci.getLevel(),
                voci.getLevelChangedAt(), List.copyOf(voci.getExamples()), voci.getCreatedAt(),
                Tags.names(voci.getTags()));
    }
}
