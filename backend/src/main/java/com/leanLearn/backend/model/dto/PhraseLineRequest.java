package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.leanLearn.backend.model.entity.PhraseLine;
import org.jspecify.annotations.Nullable;

@Schema(description = "One line of a phrase or scene")
public record PhraseLineRequest(
        @Schema(description = "Who says the line; required on every line of a scene, absent in a plain phrase",
                example = "Liisa")
        @Size(max = PhraseLineRequest.MAX_SPEAKER_LENGTH) @Nullable String speaker,
        @Schema(description = "The line in the language being learned", example = "Mitä kuuluu?")
        @NotBlank @Size(max = PhraseLineRequest.MAX_TEXT_LENGTH) String text,
        @Schema(description = "Its translation", example = "How are you?")
        @NotBlank @Size(max = PhraseLineRequest.MAX_TEXT_LENGTH) String translation) {

    public static final int MAX_SPEAKER_LENGTH = 50;
    public static final int MAX_TEXT_LENGTH = 500;

    /**
     * Strips the values before they are validated, see {@link VociRequest}. A blank speaker is none; a null text or
     * translation stays null for {@code @NotBlank} to reject.
     */
    public PhraseLineRequest {
        speaker = speaker == null || speaker.isBlank() ? null : speaker.strip();
        text = text == null ? null : text.strip();
        translation = translation == null ? null : translation.strip();
    }

    /** A line without speaker. */
    public PhraseLineRequest(String text, String translation) {
        this(null, text, translation);
    }

    public PhraseLine toLine() {
        return new PhraseLine(speaker, text, translation);
    }
}
