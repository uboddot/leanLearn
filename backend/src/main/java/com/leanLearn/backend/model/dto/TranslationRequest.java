package com.leanLearn.backend.model.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import com.leanLearn.backend.model.entity.Translation;
import org.jspecify.annotations.Nullable;

@Schema(description = "One translation of a word")
public record TranslationRequest(
        @Schema(description = "The translation", example = "house")
        @NotBlank @Size(max = 255) String text,
        @Schema(description = "Its qualifier, optional", example = "building")
        @Size(max = 255) @Nullable String note,
        @ArraySchema(schema = @Schema(description = "A usage label without commas", example = "informal"),
                arraySchema = @Schema(description = "Usage labels, optional; usually taken from the dictionary"),
                maxItems = TranslationRequest.MAX_LABELS)
        @Size(max = TranslationRequest.MAX_LABELS)
        List<@NotBlank @Size(max = TranslationRequest.MAX_LABEL_LENGTH) @Pattern(regexp = "[^,]*") String> labels) {

    /** 8 labels of 25 characters with their separators fit the 255 characters of voci_translation.labels */
    public static final int MAX_LABELS = 8;
    public static final int MAX_LABEL_LENGTH = 25;

    /**
     * Strips the values before they are validated, see {@link VociRequest}. A null text stays null; a blank note is
     * none; missing labels are none.
     */
    public TranslationRequest {
        text = text == null ? null : text.strip();
        note = note == null || note.isBlank() ? null : note.strip();
        labels = labels == null ? List.of() : labels.stream().map(l -> l == null ? null : l.strip()).toList();
    }

    /** a translation without note and labels */
    public TranslationRequest(String text) {
        this(text, null, List.of());
    }

    public Translation toTranslation() {
        return new Translation(text, note, labels);
    }
}
