package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.leanLearn.backend.model.dto.SenseDTO;

class GlossesTest {

    @Test
    void trailingExplanationBecomesTheNote() {
        assertThat(Glosses.sense("house (building meant to serve as a human abode)", List.of()))
                .isEqualTo(new SenseDTO("house", "building meant to serve as a human abode", List.of()));
    }

    @Test
    void usageNotesInBracketsJoinTheNote() {
        assertThat(Glosses.sense("to go [with illative of third infinitive ‘to do’] (move away from a point)", null))
                .isEqualTo(new SenseDTO("to go", "with illative of third infinitive ‘to do’; move away from a point",
                        List.of()));
        assertThat(Glosses.sense("to go, enter, start [(of direction or state) with illative] (general verb)", null))
                .isEqualTo(new SenseDTO("to go, enter, start", "(of direction or state) with illative; general verb",
                        List.of()));
    }

    @Test
    void glossWithoutQualifierHasNoNote() {
        assertThat(Glosses.sense(" Norway spruce, Picea abies ", List.of()))
                .isEqualTo(new SenseDTO("Norway spruce, Picea abies", null, List.of()));
        assertThat(Glosses.sense("(of a person) kind", List.of())) // only a trailing qualifier is cut off
                .isEqualTo(new SenseDTO("(of a person) kind", null, List.of()));
    }

    @Test
    void glossOfOnlyAQualifierStaysWhole() {
        assertThat(Glosses.sense("(only brackets)", List.of()))
                .isEqualTo(new SenseDTO("(only brackets)", null, List.of()));
    }

    @Test
    void labelsAreTheAllowedTagsInTheirOrder() {
        assertThat(Glosses.sense("get", List.of("colloquial", "form-of", "in-compounds", "transitive", "colloquial"))
                .labels()).containsExactly("colloquial", "transitive");
    }

    @Test
    void longTextAndNoteAreCut() {
        SenseDTO sense = Glosses.sense("x".repeat(300) + " (" + "y".repeat(300) + ")", List.of());

        assertThat(sense.text()).hasSize(Glosses.MAX_LENGTH);
        assertThat(sense.note()).hasSize(Glosses.MAX_LENGTH);
    }
}
