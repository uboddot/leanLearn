package com.leanLearn.backend.model.entity;

import jakarta.persistence.Embeddable;

import com.leanLearn.backend.model.dto.GrammarDTO;

/**
 * The grammar of a saved word or a list word, columns of {@code voci} and {@code cefr_word}. Hibernate leaves it null when all columns are null, see
 * {@link GrammarDTO}.
 */
@Embeddable
public class Grammar {

    private Short kotusType;
    private Short verbGroup;
    private String stem;
    private String pastParticiple;
    private String genitive;
    private String partitive;
    private String pluralPartitive;

    protected Grammar() {
    }

    /** @return the grammar to store, or null if the DTO is null or knows nothing */
    public static Grammar from(GrammarDTO dto) {
        if (dto == null || dto.knowsNothing()) {
            return null;
        }
        Grammar grammar = new Grammar();
        grammar.kotusType = toShort(dto.kotusType());
        grammar.verbGroup = toShort(dto.verbGroup());
        grammar.stem = dto.stem();
        grammar.pastParticiple = dto.pastParticiple();
        grammar.genitive = dto.genitive();
        grammar.partitive = dto.partitive();
        grammar.pluralPartitive = dto.pluralPartitive();
        return grammar;
    }

    /**
     * A copy to store on another row: an embeddable is never shared.
     *
     * @param other the grammar to copy, or null
     * @return the copy, or null for null
     */
    public static Grammar copyOf(Grammar other) {
        if (other == null) {
            return null;
        }
        Grammar grammar = new Grammar();
        grammar.fillMissingFrom(other);
        return grammar;
    }

    /**
     * Takes each value of the other grammar that this one does not know yet; a value it knows stays.
     *
     * @param other the grammar to fill from, or null
     * @return whether a value was filled in
     */
    public boolean fillMissingFrom(Grammar other) {
        if (other == null) {
            return false;
        }
        boolean changed = false;
        if (kotusType == null && other.kotusType != null) {
            kotusType = other.kotusType;
            changed = true;
        }
        if (verbGroup == null && other.verbGroup != null) {
            verbGroup = other.verbGroup;
            changed = true;
        }
        if (stem == null && other.stem != null) {
            stem = other.stem;
            changed = true;
        }
        if (pastParticiple == null && other.pastParticiple != null) {
            pastParticiple = other.pastParticiple;
            changed = true;
        }
        if (genitive == null && other.genitive != null) {
            genitive = other.genitive;
            changed = true;
        }
        if (partitive == null && other.partitive != null) {
            partitive = other.partitive;
            changed = true;
        }
        if (pluralPartitive == null && other.pluralPartitive != null) {
            pluralPartitive = other.pluralPartitive;
            changed = true;
        }
        return changed;
    }

    public GrammarDTO toDTO() {
        return new GrammarDTO(toInteger(kotusType), toInteger(verbGroup), stem, pastParticiple, genitive, partitive,
                pluralPartitive).orNull();
    }

    private static Short toShort(Integer value) {
        return value == null ? null : value.shortValue();
    }

    private static Integer toInteger(Short value) {
        return value == null ? null : value.intValue();
    }
}
