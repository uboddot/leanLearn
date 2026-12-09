package com.leanLearn.backend.model;

/** How well a word was known when practicing it. */
public enum PracticeResult {
    /** Known: the word moves up one level (at most {@link Voci#MAX_LEVEL}). */
    KNOWN,
    /** Almost known: the level stays as it is. */
    STAY,
    /** Not known: the word goes back to {@link Voci#MIN_LEVEL}. */
    RESET
}
