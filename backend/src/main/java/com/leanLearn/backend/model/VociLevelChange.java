package com.leanLearn.backend.model;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A level a word got at some time: level 1 when it is added, then every change from practicing. */
@Entity
@Table(name = "voci_level_change")
public class VociLevelChange {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    private String vociId;
    private int level;
    private Instant changedAt;

    protected VociLevelChange() {
    }

    public VociLevelChange(String vociId, int level, Instant changedAt) {
        this.vociId = vociId;
        this.level = level;
        this.changedAt = changedAt;
    }

    public String getVociId() {
        return vociId;
    }

    public int getLevel() {
        return level;
    }

    public Instant getChangedAt() {
        return changedAt;
    }
}
