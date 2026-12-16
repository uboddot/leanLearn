package com.leanLearn.backend.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

/**
 * A sentence with its translation, or a scene: a short dialogue of several lines with speakers, practised as one
 * unit. A plain phrase has one line and no speaker; a scene has a title and a speaker on every line.
 */
@Entity
@Table(name = "phrase")
public class Phrase extends Practicable {

    private String title;

    /** In the order they are said. */
    @ElementCollection
    @CollectionTable(name = "phrase_line", joinColumns = @JoinColumn(name = "phrase_id"))
    @OrderColumn(name = "position")
    private List<PhraseLine> lines = new ArrayList<>();

    /** Normalised, see {@link Tags}. */
    @ElementCollection
    @CollectionTable(name = "phrase_tag", joinColumns = @JoinColumn(name = "phrase_id"))
    @Column(name = "tag", length = Tags.MAX_LENGTH)
    private Set<String> tags = new HashSet<>();

    protected Phrase() {
    }

    public Phrase(String userId, String title, List<PhraseLine> lines, Instant now) {
        super(userId, now);
        setContent(title, lines);
    }

    @Override
    public LevelChange levelChange(Instant changedAt) {
        return LevelChange.forPhrase(getId(), getLevel(), changedAt);
    }

    /** The title of a scene, or null. */
    public String getTitle() {
        return title;
    }

    public List<PhraseLine> getLines() {
        return lines;
    }

    public Set<String> getTags() {
        return tags;
    }

    /** Replaces the tags; they are normalised already, see {@link Tags}. */
    public void setTags(Collection<String> tags) {
        this.tags.clear();
        this.tags.addAll(tags);
    }

    public void setContent(String title, List<PhraseLine> lines) {
        this.title = title;
        this.lines.clear();
        this.lines.addAll(lines);
    }
}
