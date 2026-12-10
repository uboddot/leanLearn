package com.leanLearn.backend.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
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
    private String translation;
    private int level;
    private Instant levelChangedAt;
    private Instant createdAt;

    @ElementCollection
    @CollectionTable(name = "voci_example", joinColumns = @JoinColumn(name = "voci_id"))
    @OrderColumn(name = "position")
    @Column(name = "sentence")
    private List<String> examples = new ArrayList<>();

    protected Voci() {
    }

    public Voci(String userId, String original, String translation, List<String> examples, Instant now) {
        this.userId = userId;
        this.original = original;
        this.translation = translation;
        this.examples.addAll(examples);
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

    public String getTranslation() {
        return translation;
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

    public List<String> getExamples() {
        return examples;
    }

    public void setText(String original, String translation, List<String> examples) {
        this.original = original;
        this.translation = translation;
        this.examples.clear();
        this.examples.addAll(examples);
    }

    public void setLevel(int level, Instant now) {
        this.level = level;
        this.levelChangedAt = now;
    }
}
