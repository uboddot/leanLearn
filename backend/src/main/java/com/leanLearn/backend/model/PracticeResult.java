package com.leanLearn.backend.model;

import com.leanLearn.backend.model.entity.Practicable;

/** How well a word or phrase was known when practicing it. */
public enum PracticeResult {
    /** Known: it moves up one level (at most {@link Practicable#MAX_LEVEL}). */
    KNOWN,
    /** Almost known: the level stays as it is. */
    STAY,
    /** Not known: it goes back to {@link Practicable#MIN_LEVEL}. */
    RESET;

    /** The level after this answer for something at the given level. */
    public int nextLevel(int level) {
        return switch (this) {
            case KNOWN -> Math.min(level + 1, Practicable.MAX_LEVEL);
            case STAY -> level;
            case RESET -> Practicable.MIN_LEVEL;
        };
    }
}
