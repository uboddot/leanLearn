package com.leanLearn.backend.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A word of a CEFR word list")
public record CefrWordDTO(
        String id,
        @Schema(description = "The Finnish word", example = "iso") String original,
        @Schema(description = "The part of speech as the dictionary names it, or null", example = "adj",
                nullable = true)
        String pos,
        @ArraySchema(arraySchema = @Schema(description = "English translations, the main one first. Never empty."))
        List<TranslationDTO> translations) {

    public static CefrWordDTO from(CefrWord word) {
        return new CefrWordDTO(word.getId(), word.getOriginal(), word.getPos(),
                word.getTranslations().stream().map(TranslationDTO::from).toList());
    }
}
