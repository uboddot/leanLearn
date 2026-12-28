package com.leanLearn.backend.model.entity;

import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import com.leanLearn.backend.model.Tags;

/**
 * A topic such as food or work that a user gives their words and phrases; one row per user and name, shared by
 * the words and phrases that have it. Its name is normalised, see {@link Tags}, and never changes. Two tags are
 * equal when they belong to the same user and have the same name, also before they are saved.
 */
@Entity
@Table(name = "tag")
public class Tag {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    private String userId;
    @Column(length = Tags.MAX_LENGTH)
    private String name;

    protected Tag() {
    }

    /** @param name normalised, see {@link Tags} */
    public Tag(String userId, String name) {
        this.userId = userId;
        this.name = name;
    }

    public String getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public String getName() {
        return name;
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof Tag tag && Objects.equals(userId, tag.userId) && Objects.equals(name, tag.name);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, name);
    }

    @Override
    public String toString() {
        return name;
    }
}
