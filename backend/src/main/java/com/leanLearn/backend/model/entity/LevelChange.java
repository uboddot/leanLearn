package com.leanLearn.backend.model.entity;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A level a word or a phrase got at some time: level 1 when it is added, then every change from practicing. Exactly
 * one of {@code vociId} and {@code phraseId} is set.
 */
@Entity
@Table(name = "level_change")
public class LevelChange {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    private String vociId;
    private String phraseId;
    private int level;
    private Instant changedAt;

    protected LevelChange() {
    }

    private LevelChange(String vociId, String phraseId, int level, Instant changedAt) {
        this.vociId = vociId;
        this.phraseId = phraseId;
        this.level = level;
        this.changedAt = changedAt;
    }

    public static LevelChange forVoci(String vociId, int level, Instant changedAt) {
        return new LevelChange(vociId, null, level, changedAt);
    }

    public static LevelChange forPhrase(String phraseId, int level, Instant changedAt) {
        return new LevelChange(null, phraseId, level, changedAt);
    }

    /** The word that got the level, or null for a phrase. */
    public String getVociId() {
        return vociId;
    }

    /** The phrase that got the level, or null for a word. */
    public String getPhraseId() {
        return phraseId;
    }

    public int getLevel() {
        return level;
    }

    public Instant getChangedAt() {
        return changedAt;
    }
}
