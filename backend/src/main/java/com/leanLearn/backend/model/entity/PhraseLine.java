package com.leanLearn.backend.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** One line of a phrase, a row of {@code phrase_line}. */
@Embeddable
public class PhraseLine {

    private String speaker;
    @Column(name = "text")
    private String text;
    private String translation;

    protected PhraseLine() {
    }

    /**
     * @param speaker who says the line in a scene, or null in a plain phrase
     */
    public PhraseLine(String speaker, String text, String translation) {
        this.speaker = speaker;
        this.text = text;
        this.translation = translation;
    }

    /** Who says the line in a scene, or null. */
    public String getSpeaker() {
        return speaker;
    }

    public String getText() {
        return text;
    }

    public String getTranslation() {
        return translation;
    }
}
