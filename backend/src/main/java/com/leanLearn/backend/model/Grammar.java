package com.leanLearn.backend.model;

import jakarta.persistence.Embeddable;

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
