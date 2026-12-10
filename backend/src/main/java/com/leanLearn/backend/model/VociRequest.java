package com.leanLearn.backend.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "The text of a vocabulary word")
public record VociRequest(
        @Schema(description = "The word to learn", example = "danke")
        @NotBlank @Size(max = 255) String original,
        @Schema(description = "Its translation", example = "kiitos")
        @NotBlank @Size(max = 255) String translation,
        @ArraySchema(schema = @Schema(description = "A sentence using the word", example = "Danke für alles!"),
                arraySchema = @Schema(description = "Example sentences in their order, optional"),
                maxItems = VociRequest.MAX_EXAMPLES)
        @Size(max = VociRequest.MAX_EXAMPLES)
        List<@NotBlank @Size(max = VociRequest.MAX_EXAMPLE_LENGTH) String> examples) {

    public static final int MAX_EXAMPLES = 20;
    public static final int MAX_EXAMPLE_LENGTH = 500;

    /**
     * Strips every value before it is validated, so {@code @NotBlank} sees what gets stored: a value of only
     * Unicode spaces (e.g. U+3000) becomes blank and is rejected. Missing examples mean none; a null
     * sentence stays null for {@code @NotBlank} to reject.
     */
    public VociRequest {
        original = strip(original);
        translation = strip(translation);
        examples = examples == null ? List.of() : examples.stream().map(VociRequest::strip).toList();
    }

    private static String strip(String value) {
        return value == null ? null : value.strip();
    }

    /** A word without example sentences. */
    public VociRequest(String original, String translation) {
        this(original, translation, List.of());
    }
}
