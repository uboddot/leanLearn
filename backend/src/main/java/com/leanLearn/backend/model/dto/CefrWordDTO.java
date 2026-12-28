package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;

import com.leanLearn.backend.model.entity.CefrWord;
import org.jspecify.annotations.Nullable;

@Schema(description = "A word of a CEFR word list")
public record CefrWordDTO(
        String id,
        @Schema(description = "The Finnish word", example = "iso") String original,
        @Schema(description = "The part of speech as the dictionary names it, or null", example = "adj",
                nullable = true)
        @Nullable String pos,
        @Schema(description = "Pronunciation in IPA, or null", example = "/ˈiso/", nullable = true)
        @Nullable String ipa,
        @Schema(description = "Grammar as the dictionary shows it, or null", nullable = true)
        @Nullable GrammarDTO grammar,
        @ArraySchema(arraySchema = @Schema(description = "English translations, the main one first. Never empty."))
        List<TranslationDTO> translations) {

    public static CefrWordDTO from(CefrWord word) {
        return new CefrWordDTO(word.getId(), word.getOriginal(), word.getPos(), word.getIpa(),
                word.getGrammar() == null ? null : word.getGrammar().toDTO(),
                word.getTranslations().stream().map(TranslationDTO::from).toList());
    }
}
