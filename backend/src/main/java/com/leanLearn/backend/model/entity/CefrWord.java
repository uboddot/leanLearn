package com.leanLearn.backend.model.entity;

import java.util.ArrayList;
import java.util.List;

import org.hibernate.annotations.Immutable;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

/**
 * A word of a shared CEFR word list, e.g. "iso" in A1. Owned by no user and read-only: the lists are seeded by
 * Flyway migrations.
 */
@Entity
@Immutable
@Table(name = "cefr_word")
public class CefrWord {

    @Id
    private String id;
    /** e.g. A1, A2 */
    private String level;
    /** the place in its level's list, from 0 */
    private int position;
    private String original;
    private String pos;
    @Column(length = 100)
    private String ipa;
    @Embedded
    private Grammar grammar;

    /** The first one is the main translation. */
    @ElementCollection
    @CollectionTable(name = "cefr_word_translation", joinColumns = @JoinColumn(name = "cefr_word_id"))
    @OrderColumn(name = "position")
    private List<Translation> translations = new ArrayList<>();

    protected CefrWord() {
    }

    /**
     * @param ipa the pronunciation, or null
     * @param grammar the grammar, or null if none is known
     */
    public CefrWord(String id, String level, int position, String original, String pos, String ipa, Grammar grammar,
            List<Translation> translations) {
        this.id = id;
        this.level = level;
        this.position = position;
        this.original = original;
        this.pos = pos;
        this.ipa = ipa;
        this.grammar = grammar;
        this.translations.addAll(translations);
    }

    public String getId() {
        return id;
    }

    public String getLevel() {
        return level;
    }

    public int getPosition() {
        return position;
    }

    public String getOriginal() {
        return original;
    }

    public String getPos() {
        return pos;
    }

    /** The pronunciation in IPA, or null. */
    public String getIpa() {
        return ipa;
    }

    /** The grammar, or null if none is known. */
    public Grammar getGrammar() {
        return grammar;
    }

    public List<Translation> getTranslations() {
        return translations;
    }
}
