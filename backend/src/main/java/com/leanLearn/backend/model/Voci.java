package com.leanLearn.backend.model;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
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
    private String translation;
    private int level;
    private Instant levelChangedAt;

    protected Voci() {
    }

    public Voci(String userId, String original, String translation, Instant now) {
        this.userId = userId;
        this.original = original;
        this.translation = translation;
        this.level = MIN_LEVEL;
        this.levelChangedAt = now;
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

    public String getTranslation() {
        return translation;
    }

    public int getLevel() {
        return level;
    }

    public Instant getLevelChangedAt() {
        return levelChangedAt;
    }

    public void setText(String original, String translation) {
        this.original = original;
        this.translation = translation;
    }

    public void setLevel(int level, Instant now) {
        this.level = level;
        this.levelChangedAt = now;
    }
}
