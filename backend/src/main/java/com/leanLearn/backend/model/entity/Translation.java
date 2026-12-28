package com.leanLearn.backend.model.entity;

import java.util.Arrays;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** One translation of a word, a row of {@code voci_translation} or {@code cefr_word_translation}. */
@Embeddable
public class Translation {

    /** how the labels are joined in their column; a label never contains a comma, see {@link TranslationRequest} */
    private static final String LABEL_SEPARATOR = ", ";

    @Column(name = "text")
    private String text;
    private String note;
    private String labels;

    protected Translation() {
    }

    public Translation(String text) {
        this(text, null, List.of());
    }

    /**
     * @param note the qualifier, e.g. "building" for "house", or null
     * @param labels usage labels, e.g. colloquial; may be empty
     */
    public Translation(String text, String note, List<String> labels) {
        this.text = text;
        this.note = note;
        this.labels = labels.isEmpty() ? null : String.join(LABEL_SEPARATOR, labels);
    }

    /** A copy to store on another row: an embeddable is never shared. */
    public Translation copy() {
        Translation translation = new Translation();
        translation.text = text;
        translation.note = note;
        translation.labels = labels;
        return translation;
    }

    public String getText() {
        return text;
    }

    public String getNote() {
        return note;
    }

    public List<String> getLabels() {
        return labels == null || labels.isBlank() ? List.of() : Arrays.asList(labels.split(LABEL_SEPARATOR));
    }
}
