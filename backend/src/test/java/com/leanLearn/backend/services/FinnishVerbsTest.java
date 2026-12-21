package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.leanLearn.backend.model.dto.WordFormDTO;

class FinnishVerbsTest {

    private static final List<String> PAST_PARTICIPLE = List.of("infinitive-i-long", "past");
    private static final List<String> FIRST_PERSON_SINGULAR =
            List.of("first-person", "indicative", "present", "singular");

    @Test
    void kotusTypeIsTheLeadingNumberOfTheClassEntry() {
        assertThat(FinnishVerbs.kotusType("64/juoda")).contains(64);
        assertThat(FinnishVerbs.kotusType("75/selvitä")).contains(75);
        assertThat(FinnishVerbs.kotusType("73*D/salata")).contains(73);
        assertThat(FinnishVerbs.kotusType("71*D/nähdä")).contains(71);
    }

    @Test
    void classEntryWithoutTypeHasNone() {
        assertThat(FinnishVerbs.kotusType("no gradation")).isEmpty();
        assertThat(FinnishVerbs.kotusType("k–∅ gradation")).isEmpty();
        assertThat(FinnishVerbs.kotusType("64")).isEmpty();
        assertThat(FinnishVerbs.kotusType("99999999999/juoda")).isEmpty(); // would overflow an int
        assertThat(FinnishVerbs.kotusType("")).isEmpty();
        assertThat(FinnishVerbs.kotusType(null)).isEmpty();
    }

    @Test
    void groupFollowsTheKotusType() {
        assertThat(FinnishVerbs.group(52)).contains(1);
        assertThat(FinnishVerbs.group(61)).contains(1);
        assertThat(FinnishVerbs.group(76)).contains(1); // taitaa
        assertThat(FinnishVerbs.group(62)).contains(2);
        assertThat(FinnishVerbs.group(64)).contains(2); // syödä
        assertThat(FinnishVerbs.group(65)).contains(2);
        assertThat(FinnishVerbs.group(71)).contains(2); // tehdä
        assertThat(FinnishVerbs.group(66)).contains(3);
        assertThat(FinnishVerbs.group(67)).contains(3); // tulla
        assertThat(FinnishVerbs.group(70)).contains(3);
        assertThat(FinnishVerbs.group(73)).contains(4);
        assertThat(FinnishVerbs.group(75)).contains(4);
        assertThat(FinnishVerbs.group(69)).contains(5); // valita
        assertThat(FinnishVerbs.group(72)).contains(6); // vanheta
    }

    @Test
    void salataIsGroupFour() {
        assertThat(FinnishVerbs.kotusType("73*D/salata").flatMap(FinnishVerbs::group)).contains(4);
    }

    @Test
    void ambiguousDefectiveAndNonVerbTypesHaveNoGroup() {
        assertThat(FinnishVerbs.group(68)).isEmpty(); // tupakoida: group 1 or 5
        assertThat(FinnishVerbs.group(77)).isEmpty();
        assertThat(FinnishVerbs.group(78)).isEmpty();
        assertThat(FinnishVerbs.group(51)).isEmpty();
        assertThat(FinnishVerbs.group(1)).isEmpty();
    }

    @Test
    void stemIsTheFirstPersonSingularWithoutItsN() {
        assertThat(FinnishVerbs.stem("syön")).contains("syö");
        assertThat(FinnishVerbs.stem("haluan")).contains("halua");
        assertThat(FinnishVerbs.stem("valitsen")).contains("valitse");
        assertThat(FinnishVerbs.stem("otan")).contains("ota"); // weak grade
    }

    @Test
    void formWithoutFinalNHasNoStem() {
        assertThat(FinnishVerbs.stem("syö")).isEmpty();
        assertThat(FinnishVerbs.stem("n")).isEmpty();
        assertThat(FinnishVerbs.stem(null)).isEmpty();
    }

    @Test
    void firstPersonSingularIsTheFirstExactlyTaggedForm() {
        List<WordFormDTO> forms = List.of(
                new WordFormDTO("en tupakoi", List.of("first-person", "indicative", "negative", "present", "singular")),
                new WordFormDTO("olen tupakoinut", List.of("first-person", "indicative", "perfect", "singular")),
                new WordFormDTO("tupakoin", FIRST_PERSON_SINGULAR),
                new WordFormDTO("tupakoitsen", FIRST_PERSON_SINGULAR));

        assertThat(FinnishVerbs.firstPersonSingular(forms)).contains("tupakoin");
        assertThat(FinnishVerbs.firstPersonSingular(forms.subList(0, 2))).isEmpty();
    }

    @Test
    void pastParticipleIsTheActiveOne() {
        List<WordFormDTO> forms = List.of(
                new WordFormDTO("syöty", PAST_PARTICIPLE),
                new WordFormDTO("syönyt", PAST_PARTICIPLE));
        assertThat(FinnishVerbs.pastParticiple(forms)).contains("syönyt");

        assertThat(FinnishVerbs.pastParticiple(List.of(
                new WordFormDTO("haluttu", PAST_PARTICIPLE),
                new WordFormDTO("halunnut", PAST_PARTICIPLE)))).contains("halunnut");
        assertThat(FinnishVerbs.pastParticiple(List.of(
                new WordFormDTO("tultu", PAST_PARTICIPLE),
                new WordFormDTO("tullut", PAST_PARTICIPLE)))).contains("tullut");
    }

    @Test
    void withoutActivePastParticipleThereIsNone() {
        assertThat(FinnishVerbs.pastParticiple(List.of(new WordFormDTO("syöty", PAST_PARTICIPLE)))).isEmpty();
        assertThat(FinnishVerbs.pastParticiple(List.of(
                new WordFormDTO("syönyt", List.of("active", "participle", "past"))))).isEmpty();
    }
}
