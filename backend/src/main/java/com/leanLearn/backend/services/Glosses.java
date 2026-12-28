package com.leanLearn.backend.services;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.leanLearn.backend.model.dto.SenseDTO;
import org.jspecify.annotations.Nullable;

/**
 * Turns a dictionary meaning into a vocabulary translation: "house (building meant to serve as a human abode)"
 * becomes "house" with the note "building meant to serve as a human abode"; "to go [with illative] (move away)"
 * becomes "to go" with the note "with illative; move away".
 */
public final class Glosses {

    /** as long as a translation or note may be, see voci_translation */
    public static final int MAX_LENGTH = 255;
    public static final int MAX_LABELS = 8;

    /** Sense tags shown as usage labels; other tags (e.g. form-of, in-compounds) are grammar or bookkeeping. */
    public static final Set<String> LABELS = Set.of("archaic", "colloquial", "dated", "derogatory", "dialectal",
            "figuratively", "formal", "humorous", "impersonal", "informal", "intransitive", "literary",
            "nonstandard", "obsolete", "rare", "slang", "transitive", "vulgar");

    private static final Pattern BRACKETS = Pattern.compile("\\s*\\[([^\\]]*)]");
    private static final Pattern TRAILING_PARENS = Pattern.compile("\\s*\\(([^()]*)\\)\\s*$");

    private Glosses() {
    }

    /**
     * Splits a gloss into its translation and note, and keeps the tags that are usage labels, in their order. A
     * gloss that is all qualifier, e.g. "(only brackets)", stays whole and has no note.
     */
    public static SenseDTO sense(String gloss, @Nullable List<String> tags) {
        String whole = gloss.strip();
        List<String> notes = new ArrayList<>();
        Matcher brackets = BRACKETS.matcher(whole);
        String text = brackets.replaceAll(match -> {
            notes.add(match.group(1).strip());
            return "";
        });
        Matcher trailing = TRAILING_PARENS.matcher(text);
        if (trailing.find()) {
            notes.add(trailing.group(1).strip());
            text = text.substring(0, trailing.start());
        }
        text = text.strip();
        if (text.isEmpty()) {
            return new SenseDTO(cut(whole), null, labels(tags));
        }
        String note = String.join("; ", notes.stream().filter(n -> !n.isEmpty()).toList());
        return new SenseDTO(cut(text), note.isEmpty() ? null : cut(note), labels(tags));
    }

    private static List<String> labels(@Nullable List<String> tags) {
        return tags == null ? List.of() : tags.stream()
                .filter(tag -> tag != null && LABELS.contains(tag)) // Set.of throws on contains(null)
                .distinct()
                .limit(MAX_LABELS)
                .toList();
    }

    private static String cut(String text) {
        return text.length() <= MAX_LENGTH ? text : text.substring(0, MAX_LENGTH);
    }
}
