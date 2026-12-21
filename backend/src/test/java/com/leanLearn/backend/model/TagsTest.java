package com.leanLearn.backend.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Arrays;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;
import com.leanLearn.backend.model.entity.Tag;
import com.leanLearn.backend.model.dto.PhraseLineRequest;
import com.leanLearn.backend.model.dto.PhraseRequest;
import com.leanLearn.backend.model.dto.TranslationRequest;
import com.leanLearn.backend.model.dto.VociRequest;

class TagsTest {

    @Test
    void aTagIsStrippedLowercasedAndHasItsInnerWhitespaceCollapsed() {
        assertEquals("food", Tags.normalise("  Food "));
        assertEquals("street food", Tags.normalise("Street \t  FOOD"));
        assertEquals("äiti ja öljy", Tags.normalise("ÄITI ja　ÖLJY")); // no-break and ideographic space
        assertEquals("", Tags.normalise("　 "));
        assertNull(Tags.normalise((String) null));
    }

    @Test
    void lowercasingUsesTheFinnishLocaleNotTheDefault() {
        assertEquals("istanbul", Tags.normalise("ISTANBUL")); // a Turkish default locale would make it ıstanbul
    }

    @Test
    void normalisingAListDropsRepeatsAndKeepsTheFirstOrder() {
        assertEquals(List.of("work", "food"), Tags.normalise(List.of("Work", " food", "WORK", "food ")));
        assertEquals(List.of(), Tags.normalise((List<String>) null));
        assertEquals(Arrays.asList("a", null), Tags.normalise(Arrays.asList("a", null, null)));
    }

    @Test
    void aTagHasOneToThirtyCharactersAndNoComma() {
        assertTrue(Tags.isValid(List.of("a", "x".repeat(Tags.MAX_LENGTH))));
        assertTrue(Tags.isValid(List.of("ä".repeat(Tags.MAX_LENGTH))));
        assertTrue(Tags.isValid(List.of("😀".repeat(Tags.MAX_LENGTH)))); // counted as the database does
        assertFalse(Tags.isValid(List.of("x".repeat(Tags.MAX_LENGTH + 1))));
        assertFalse(Tags.isValid(List.of("")));
        assertFalse(Tags.isValid(List.of("food, work")));
        assertFalse(Tags.isValid(Arrays.asList("food", null)));
    }

    @Test
    void anItemHasAtMostTenTags() {
        List<String> ten = IntStream.range(0, Tags.MAX_TAGS).mapToObj(i -> "t" + i).toList();
        List<String> eleven = IntStream.range(0, Tags.MAX_TAGS + 1).mapToObj(i -> "t" + i).toList();

        assertTrue(Tags.isValid(List.of()));
        assertTrue(Tags.isValid(ten));
        assertFalse(Tags.isValid(eleven));
    }

    @Test
    void repeatsDoNotCountTowardsTheLimit() {
        List<String> tags = Tags.normalise(IntStream.range(0, Tags.MAX_TAGS * 2)
                .mapToObj(i -> i % 2 == 0 ? "t" + i / 2 : "T" + i / 2).toList());

        assertEquals(Tags.MAX_TAGS, tags.size());
        assertTrue(Tags.isValid(tags));
    }

    @Test
    void requestsNormaliseAndValidateTheirTags() {
        VociRequest word = new VociRequest("talo", null, List.of(new TranslationRequest("house")), List.of(), null,
                null, List.of(" Home ", "HOME", "building"));
        PhraseRequest phrase = new PhraseRequest(null, List.of(new PhraseLineRequest("Hei", "Hi")), null);

        assertEquals(List.of("home", "building"), word.tags());
        assertTrue(word.isTagsValid());
        assertEquals(List.of(), phrase.tags());
        assertTrue(phrase.isTagsValid());
        assertFalse(new PhraseRequest(null, List.of(new PhraseLineRequest("Hei", "Hi")), List.of(" ")).isTagsValid());
    }

    @Test
    void namesAreSortedAlphabetically() {
        assertEquals(List.of("food", "home", "work"),
                Tags.names(List.of(new Tag("u1", "work"), new Tag("u1", "food"), new Tag("u1", "home"))));
    }
}
