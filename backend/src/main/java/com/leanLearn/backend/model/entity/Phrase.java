package com.leanLearn.backend.model.entity;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import jakarta.persistence.CollectionTable;

import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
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

    /** The user's tags it has, see {@link Tag}. */
    @ManyToMany
    @JoinTable(name = "phrase_tag", joinColumns = @JoinColumn(name = "phrase_id"),
            inverseJoinColumns = @JoinColumn(name = "tag_id"))
    private Set<Tag> tags = new HashSet<>();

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

    public Set<Tag> getTags() {
        return tags;
    }

    /** Replaces the tags; they are tags of the same user, see TagService.resolve. */
    public void setTags(Collection<Tag> tags) {
        this.tags.clear();
        this.tags.addAll(tags);
    }

    public void setContent(String title, List<PhraseLine> lines) {
        this.title = title;
        this.lines.clear();
        this.lines.addAll(lines);
    }
}
