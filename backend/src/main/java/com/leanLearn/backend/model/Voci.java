package com.leanLearn.backend.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

@Entity
@Table(name = "voci")
public class Voci {

    public static final int MIN_LEVEL = 1;
    public static final int MAX_LEVEL = 4;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    private String userId;
    private String original;
    @Column(length = 20)
    private String pos;
    @Column(length = 100)
    private String ipa;
    @Embedded
    private Grammar grammar;
    /** The order of this sense among the user's words with the same original, from 0. */
    private int sensePosition;
    private int level;
    private Instant levelChangedAt;
    private Instant createdAt;

    @ElementCollection
    @CollectionTable(name = "voci_example", joinColumns = @JoinColumn(name = "voci_id"))
    @OrderColumn(name = "position")
    @Column(name = "sentence")
    private List<String> examples = new ArrayList<>();

    /** In the order the user chose; the first one is the main translation. */
    @ElementCollection
    @CollectionTable(name = "voci_translation", joinColumns = @JoinColumn(name = "voci_id"))
    @OrderColumn(name = "position")
    private List<Translation> translations = new ArrayList<>();

    protected Voci() {
    }

    public Voci(String userId, String original, String pos, List<Translation> translations, List<String> examples,
            Instant now) {
        this.userId = userId;
        setText(original, pos, translations, examples);
        this.level = MIN_LEVEL;
        this.levelChangedAt = now;
        this.createdAt = now;
    }

    public String getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public String getOriginal() {
        return original;
    }

    /** The part of speech, e.g. noun, or null. */
    public String getPos() {
        return pos;
    }

    public List<Translation> getTranslations() {
        return translations;
    }

    public int getLevel() {
        return level;
    }

    public int getSensePosition() {
        return sensePosition;
    }

    public void setSensePosition(int sensePosition) {
        this.sensePosition = sensePosition;
    }

    public Instant getLevelChangedAt() {
        return levelChangedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public List<String> getExamples() {
        return examples;
    }

    /** The pronunciation in IPA, or null. */
    public String getIpa() {
        return ipa;
    }

    /** The grammar, or null if none is known. */
    public Grammar getGrammar() {
        return grammar;
    }

    /**
     * Sets how the word is pronounced and inflected, as the dictionary shows it.
     *
     * @param ipa the pronunciation, or null
     * @param grammar the grammar, or null
     */
    public void setDictionaryInfo(String ipa, Grammar grammar) {
        this.ipa = ipa;
        this.grammar = grammar;
    }

    public void setText(String original, String pos, List<Translation> translations, List<String> examples) {
        this.original = original;
        this.pos = pos;
        this.translations.clear();
        this.translations.addAll(translations);
        this.examples.clear();
        this.examples.addAll(examples);
    }

    public void setLevel(int level, Instant now) {
        this.level = level;
        this.levelChangedAt = now;
    }
}
