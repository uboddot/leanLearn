package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import com.leanLearn.backend.model.entity.PhraseLine;

@Schema(description = "One line of a phrase or scene")
public record PhraseLineDTO(
        @Schema(description = "Who says the line in a scene, or null in a plain phrase", example = "Liisa",
                nullable = true) String speaker,
        @Schema(description = "The line in the language being learned", example = "Mitä kuuluu?") String text,
        @Schema(description = "Its translation", example = "How are you?") String translation) {

    public static PhraseLineDTO from(PhraseLine line) {
        return new PhraseLineDTO(line.getSpeaker(), line.getText(), line.getTranslation());
    }
}
