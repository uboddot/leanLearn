package com.leanLearn.backend.model;

/** How far the admin is with a feedback. */
public enum FeedbackStatus {
    /** New, nothing done yet. */
    OPEN,
    /** Being worked on. */
    IN_PROGRESS,
    /** Done or declined. */
    RESOLVED
}
