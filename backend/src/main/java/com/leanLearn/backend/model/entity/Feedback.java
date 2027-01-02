package com.leanLearn.backend.model.entity;

import java.time.Instant;

import com.leanLearn.backend.model.FeedbackStatus;
import com.leanLearn.backend.model.FeedbackType;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A bug report, idea or other feedback from a visitor or a user, for the admin. */
@Entity
@Table(name = "feedback")
public class Feedback {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    /** The user who sent it, or null for a visitor or a deleted user. */
    private String userId;
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private FeedbackType type;
    @Column(length = 2000)
    private String message;
    /** How to reach a visitor, or null. */
    private String contact;
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private FeedbackStatus status;
    /** The linked GitHub issue, or null. */
    private Integer issueNumber;
    private Instant createdAt;

    protected Feedback() {
    }

    public Feedback(String userId, FeedbackType type, String message, String contact) {
        this.userId = userId;
        this.type = type;
        this.message = message;
        this.contact = contact;
        this.status = FeedbackStatus.OPEN;
        this.createdAt = Instant.now();
    }

    public String getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public FeedbackType getType() {
        return type;
    }

    public String getMessage() {
        return message;
    }

    public String getContact() {
        return contact;
    }

    public FeedbackStatus getStatus() {
        return status;
    }

    public void setStatus(FeedbackStatus status) {
        this.status = status;
    }

    public Integer getIssueNumber() {
        return issueNumber;
    }

    public void setIssueNumber(Integer issueNumber) {
        this.issueNumber = issueNumber;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
