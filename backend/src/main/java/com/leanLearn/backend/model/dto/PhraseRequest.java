package com.leanLearn.backend.model.dto;

import java.util.List;
import java.util.Objects;

import com.fasterxml.jackson.annotation.JsonIgnore;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.model.entity.PhraseLine;
import org.jspecify.annotations.Nullable;

@Schema(description = "The content of a phrase: one line without speaker for a plain phrase, or a title and several "
        + "lines with speakers for a scene")
public record PhraseRequest(
        @Schema(description = "The title of a scene, optional", example = "At the café")
        @Size(max = PhraseRequest.MAX_TITLE_LENGTH) @Nullable String title,
        @ArraySchema(arraySchema = @Schema(description = "The lines in the order they are said. Either every line "
                + "has a speaker or none has."),
                minItems = 1, maxItems = PhraseRequest.MAX_LINES)
        @NotEmpty @Size(min = 1, max = PhraseRequest.MAX_LINES)
        List<@NotNull @Valid PhraseLineRequest> lines,
        @ArraySchema(schema = @Schema(description = "A topic, stored lowercase with its whitespace collapsed",
                example = "food", maxLength = Tags.MAX_LENGTH),
                arraySchema = @Schema(description = "Tags, optional; repeats count once. Replaces the phrase's "
                        + "tags."),
                maxItems = Tags.MAX_TAGS)
        List<String> tags) {

    public static final int MAX_TITLE_LENGTH = 255;
    public static final int MAX_LINES = 30;

    /**
     * Strips the title before it is validated, see {@link VociRequest}; a blank title is none. Missing tags are none;
     * the tags are normalised, see {@link Tags}.
     */
    public PhraseRequest {
        title = title == null || title.isBlank() ? null : title.strip();
        tags = Tags.normalise(tags);
    }

    /** A phrase without tags. */
    public PhraseRequest(@Nullable String title, List<PhraseLineRequest> lines) {
        this(title, lines, List.of());
    }

    /** A plain phrase: one line without speaker and no title. */
    public PhraseRequest(String text, String translation) {
        this(null, List.of(new PhraseLineRequest(text, translation)));
    }

    /** Either every line has a speaker (a scene) or none has (a plain phrase). Missing lines are checked apart. */
    @JsonIgnore
    @Schema(hidden = true)
    @AssertTrue(message = "either every line has a speaker or none has")
    public boolean isSpeakersAllOrNone() {
        if (lines == null) {
            return true;
        }
        List<PhraseLineRequest> present = lines.stream().filter(Objects::nonNull).toList();
        return present.stream().allMatch(line -> line.speaker() != null)
                || present.stream().allMatch(line -> line.speaker() == null);
    }

    @JsonIgnore
    @Schema(hidden = true)
    @AssertTrue(message = Tags.INVALID)
    public boolean isTagsValid() {
        return Tags.isValid(tags);
    }

    public List<PhraseLine> toLines() {
        return lines.stream().map(PhraseLineRequest::toLine).toList();
    }
}
