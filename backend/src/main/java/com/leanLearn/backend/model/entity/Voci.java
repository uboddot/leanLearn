package com.leanLearn.backend.model.entity;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.hibernate.annotations.BatchSize;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

@Entity
@Table(name = "voci")
public class Voci extends Practicable {

    private String original;
    @Column(length = 20)
    private String pos;
    @Column(length = 100)
    private String ipa;
    @Embedded
    private Grammar grammar;
    /** The order of this sense among the user's words with the same original, from 0. */
    private int sensePosition;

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

    /**
     * The user's tags it has, see {@link Tag}. Loaded for up to 100 words in one query: joined into the word list's
     * fetch with the translations and examples, the rows would multiply (20 x 20 x 10 per word).
     */
    @BatchSize(size = 100)
    @ManyToMany
    @JoinTable(name = "voci_tag", joinColumns = @JoinColumn(name = "voci_id"),
            inverseJoinColumns = @JoinColumn(name = "tag_id"))
    private Set<Tag> tags = new HashSet<>();

    protected Voci() {
    }

    public Voci(String userId, String original, String pos, List<Translation> translations, List<String> examples,
            Instant now) {
        super(userId, now);
        setText(original, pos, translations, examples);
    }

    @Override
    public LevelChange levelChange(Instant changedAt) {
        return LevelChange.forVoci(getId(), getLevel(), changedAt);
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

    public int getSensePosition() {
        return sensePosition;
    }

    public void setSensePosition(int sensePosition) {
        this.sensePosition = sensePosition;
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

    /**
     * Fills in the part of speech, pronunciation and grammar values the word does not have yet, e.g. from a word
     * list; a value it has stays.
     *
     * @return whether something was filled in
     */
    public boolean fillMissing(String pos, String ipa, Grammar grammar) {
        boolean changed = false;
        if (this.pos == null && pos != null) {
            this.pos = pos;
            changed = true;
        }
        if (this.ipa == null && ipa != null) {
            this.ipa = ipa;
            changed = true;
        }
        if (this.grammar == null) {
            this.grammar = Grammar.copyOf(grammar);
            changed |= grammar != null;
        } else {
            changed |= this.grammar.fillMissingFrom(grammar);
        }
        return changed;
    }

    /** Loaded in batches of 100 words, not joined: see the field. */
    public Set<Tag> getTags() {
        return tags;
    }

    /** Replaces the tags; they are tags of the same user, see TagService.resolve. */
    public void setTags(Collection<Tag> tags) {
        this.tags.clear();
        this.tags.addAll(tags);
    }

    public void setText(String original, String pos, List<Translation> translations, List<String> examples) {
        this.original = original;
        this.pos = pos;
        this.translations.clear();
        this.translations.addAll(translations);
        this.examples.clear();
        this.examples.addAll(examples);
    }
}
