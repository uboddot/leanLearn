package com.leanLearn.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** One translation of a word, a row of {@code voci_translation}. */
@Embeddable
public class Translation {

    @Column(name = "text")
    private String text;

    protected Translation() {
    }

    public Translation(String text) {
        this.text = text;
    }

    public String getText() {
        return text;
    }
}
