package com.leanLearn.backend.services;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.leanLearn.backend.model.dto.WordFormDTO;

/**
 * Facts about a Finnish verb derived from its Wiktionary conjugation table: the Kotus conjugation type, the verb group
 * taught in textbooks, the stem and the active past participle.
 */
public final class FinnishVerbs {

    /**
     * "73*D/salata": the type number, optionally "*" and a gradation letter, then the model word. Kotus types have at
     * most two digits; the cap keeps an edited Wiktionary entry from overflowing {@link Integer#parseInt}.
     */
    private static final Pattern CLASS_FORM = Pattern.compile("(\\d{1,3})(?:\\*\\p{L})?/.+");
    private static final Set<String> FIRST_PERSON_SINGULAR =
            Set.of("first-person", "indicative", "present", "singular");
    private static final Set<String> PAST_PARTICIPLE = Set.of("infinitive-i-long", "past");

    private FinnishVerbs() {
    }

    /** The Kotus type of a table's class entry, e.g. 73 for "73*D/salata"; empty for "k–∅ gradation" and the like. */
    public static Optional<Integer> kotusType(String classForm) {
        if (classForm == null) {
            return Optional.empty();
        }
        Matcher matcher = CLASS_FORM.matcher(classForm.strip());
        return matcher.matches() ? Optional.of(Integer.parseInt(matcher.group(1))) : Optional.empty();
    }

    /**
     * The verb group (1–6) of a Kotus type. Empty for types that fit no single group, e.g. 68 (tupakoida, which
     * conjugates like group 1 or 5) and the defective 77 and 78.
     */
    public static Optional<Integer> group(int kotusType) {
        Integer group;
        if (kotusType >= 52 && kotusType <= 61 || kotusType == 76) {
            group = 1;
        } else if (kotusType >= 62 && kotusType <= 65 || kotusType == 71) {
            group = 2;
        } else if (kotusType == 66 || kotusType == 67 || kotusType == 70) {
            group = 3;
        } else if (kotusType >= 73 && kotusType <= 75) {
            group = 4;
        } else if (kotusType == 69) {
            group = 5;
        } else if (kotusType == 72) {
            group = 6;
        } else {
            group = null;
        }
        return Optional.ofNullable(group);
    }

    /**
     * The first form tagged exactly as present indicative first person singular, e.g. "syön" (minä syön); negative
     * and perfect forms carry more tags. Some verbs have several forms (tupakoin, tupakoitsen).
     */
    public static Optional<String> firstPersonSingular(List<WordFormDTO> forms) {
        return forms.stream()
                .filter(form -> form.tags().size() == FIRST_PERSON_SINGULAR.size()
                        && form.tags().containsAll(FIRST_PERSON_SINGULAR))
                .map(WordFormDTO::form)
                .findFirst();
    }

    /**
     * The present stem: the first person singular without its final "n", e.g. syön -> syö, haluan -> halua,
     * valitsen -> valitse. It is the weak-grade stem (ottaa -> otan -> ota) that the personal endings attach to.
     */
    public static Optional<String> stem(String firstPersonSingular) {
        if (firstPersonSingular == null || firstPersonSingular.length() < 2 || !firstPersonSingular.endsWith("n")) {
            return Optional.empty();
        }
        return Optional.of(firstPersonSingular.substring(0, firstPersonSingular.length() - 1));
    }

    /**
     * The active past participle, e.g. "syönyt". Wiktionary tags the passive one ("syöty") the same way, but only the
     * active one ends in "ut" or "yt" (-nut, -nyt, -lut, -lyt, -rut, -sut, ...).
     */
    public static Optional<String> pastParticiple(List<WordFormDTO> forms) {
        return forms.stream()
                .filter(form -> form.tags().containsAll(PAST_PARTICIPLE))
                .map(WordFormDTO::form)
                .filter(form -> form.endsWith("ut") || form.endsWith("yt"))
                .findFirst();
    }
}
