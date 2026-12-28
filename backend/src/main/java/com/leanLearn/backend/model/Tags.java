package com.leanLearn.backend.model;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import com.leanLearn.backend.model.entity.Tag;
import org.jspecify.annotations.Nullable;

/**
 * The rules for the tags of a word or phrase, e.g. food or work, in one place. A tag is stripped, lowercased in the
 * Finnish locale and has its inner whitespace collapsed to one space; then it has 1 to {@value #MAX_LENGTH}
 * characters and no comma. An item has at most {@value #MAX_TAGS} tags and none twice.
 */
public final class Tags {

    public static final int MAX_TAGS = 10;
    /** as long as voci_tag.tag and phrase_tag.tag may be */
    public static final int MAX_LENGTH = 30;
    public static final String INVALID = "at most " + MAX_TAGS + " tags, each of 1 to " + MAX_LENGTH
            + " characters without a comma";

    private static final Locale FINNISH = Locale.forLanguageTag("fi");
    /** Unicode whitespace, so a no-break or ideographic space counts too */
    private static final Pattern WHITESPACE = Pattern.compile("(?U)\\s+");

    private Tags() {
    }

    /**
     * Normalises a tag: stripped, inner whitespace collapsed to one space, lowercased.
     *
     * @return the normalised tag, or null for null
     */
    public static @Nullable String normalise(@Nullable String tag) {
        return tag == null ? null : WHITESPACE.matcher(tag).replaceAll(" ").strip().toLowerCase(FINNISH);
    }

    /**
     * Normalises every tag and drops the repeats, keeping the first of each in its order. A null tag stays, for
     * {@link #isValid} to reject.
     *
     * @return the tags, empty for null
     */
    public static List<String> normalise(@Nullable Collection<String> tags) {
        if (tags == null) {
            return List.of();
        }
        return tags.stream().map(Tags::normalise).distinct().toList();
    }

    /** Whether normalised tags keep the rules: see the class comment. */
    public static boolean isValid(List<String> tags) {
        return tags.size() <= MAX_TAGS && tags.stream().allMatch(Tags::isValid);
    }

    private static boolean isValid(@Nullable String tag) {
        if (tag == null) {
            return false;
        }
        int length = tag.codePointCount(0, tag.length()); // as the database counts
        return length >= 1 && length <= MAX_LENGTH && tag.indexOf(',') < 0;
    }

    /** The names of the tags in alphabetical order, as the API returns them. */
    public static List<String> names(Collection<Tag> tags) {
        return tags.stream().map(Tag::getName).sorted().toList();
    }
}
