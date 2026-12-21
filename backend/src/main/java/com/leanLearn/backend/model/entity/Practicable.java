package com.leanLearn.backend.model.entity;

import java.time.Instant;

import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;

/**
 * What a user practises as one unit, a word or a phrase: its owner and its level from {@link #MIN_LEVEL} (unknown)
 * to {@link #MAX_LEVEL} (well practiced). Each subclass has its own table with these columns.
 */
@MappedSuperclass
public abstract class Practicable {

    public static final int MIN_LEVEL = 1;
    public static final int MAX_LEVEL = 4;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    private String userId;
    private int level;
    private Instant levelChangedAt;
    private Instant createdAt;

    protected Practicable() {
    }

    /** Owned by the user, created now at the first level. */
    protected Practicable(String userId, Instant now) {
        this.userId = userId;
        this.level = MIN_LEVEL;
        this.levelChangedAt = now;
        this.createdAt = now;
    }

    /** The entry for the level history: this one got its current level at the given time. */
    public abstract LevelChange levelChange(Instant changedAt);

    public String getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public int getLevel() {
        return level;
    }

    public Instant getLevelChangedAt() {
        return levelChangedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setLevel(int level, Instant now) {
        this.level = level;
        this.levelChangedAt = now;
    }
}
