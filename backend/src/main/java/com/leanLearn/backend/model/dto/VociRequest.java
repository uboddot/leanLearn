package com.leanLearn.backend.model.dto;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.model.entity.Translation;
import org.jspecify.annotations.Nullable;

@Schema(description = "The text of a vocabulary word")
public record VociRequest(
        @Schema(description = "The word to learn", example = "talo")
        @NotBlank @Size(max = 255) String original,
        @Schema(description = "Part of speech, e.g. noun or verb, optional", example = "noun")
        @Size(max = VociRequest.MAX_POS_LENGTH) @Nullable String pos,
        @ArraySchema(arraySchema = @Schema(description = "Translations in the user's order, the first is the main "
                + "one. At least one."),
                minItems = 1, maxItems = VociRequest.MAX_TRANSLATIONS)
        @NotEmpty @Size(max = VociRequest.MAX_TRANSLATIONS)
        List<@NotNull @Valid TranslationRequest> translations,
        @ArraySchema(schema = @Schema(description = "A sentence using the word", example = "Talo on iso."),
                arraySchema = @Schema(description = "Example sentences in their order, optional"),
                maxItems = VociRequest.MAX_EXAMPLES)
        @Size(max = VociRequest.MAX_EXAMPLES)
        List<@NotBlank @Size(max = VociRequest.MAX_EXAMPLE_LENGTH) String> examples,
        @Schema(description = "Pronunciation in IPA, optional; usually taken from the dictionary",
                example = "/ˈtɑlo/")
        @Size(max = VociRequest.MAX_IPA_LENGTH) @Nullable String ipa,
        @Schema(description = "Grammar, optional; usually taken from the dictionary")
        @Valid @Nullable GrammarDTO grammar,
        @ArraySchema(schema = @Schema(description = "A topic, stored lowercase with its whitespace collapsed",
                example = "food", maxLength = Tags.MAX_LENGTH),
                arraySchema = @Schema(description = "Tags, optional; repeats count once. Replaces the word's tags."),
                maxItems = Tags.MAX_TAGS)
        List<String> tags) {

    public static final int MAX_POS_LENGTH = 20;
    public static final int MAX_TRANSLATIONS = 20;
    public static final int MAX_EXAMPLES = 20;
    public static final int MAX_EXAMPLE_LENGTH = 500;
    public static final int MAX_IPA_LENGTH = 100;

    /**
     * Strips every value before it is validated, so {@code @NotBlank} sees what gets stored: a value of only
     * Unicode spaces (e.g. U+3000) becomes blank and is rejected. A blank part of speech or IPA means none, and so
     * does a grammar that knows nothing. Missing examples mean none; a null sentence stays null for
     * {@code @NotBlank} to reject. Missing tags are none; the tags are normalised, see {@link Tags}.
     */
    public VociRequest {
        original = strip(original);
        pos = strip(pos);
        if (pos != null && pos.isEmpty()) {
            pos = null;
        }
        examples = examples == null ? List.of() : examples.stream().map(VociRequest::strip).toList();
        ipa = ipa == null || ipa.isBlank() ? null : ipa.strip();
        grammar = grammar == null ? null : grammar.orNull();
        tags = Tags.normalise(tags);
    }

    @JsonIgnore
    @Schema(hidden = true)
    @AssertTrue(message = Tags.INVALID)
    public boolean isTagsValid() {
        return Tags.isValid(tags);
    }

    private static @Nullable String strip(@Nullable String value) {
        return value == null ? null : value.strip();
    }

    /** A word without tags. */
    public VociRequest(String original, @Nullable String pos, List<TranslationRequest> translations,
            List<String> examples, @Nullable String ipa, @Nullable GrammarDTO grammar) {
        this(original, pos, translations, examples, ipa, grammar, List.of());
    }

    /** A word without pronunciation, grammar and tags. */
    public VociRequest(String original, @Nullable String pos, List<TranslationRequest> translations,
            List<String> examples) {
        this(original, pos, translations, examples, null, null);
    }

    /** A word with one translation, no part of speech and no example sentences. */
    public VociRequest(String original, String translation) {
        this(original, null, List.of(new TranslationRequest(translation)), List.of());
    }

    public List<Translation> toTranslations() {
        return translations.stream().map(TranslationRequest::toTranslation).toList();
    }
}
