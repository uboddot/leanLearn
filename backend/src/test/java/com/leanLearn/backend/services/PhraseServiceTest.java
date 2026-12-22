package com.leanLearn.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.entity.Phrase;
import com.leanLearn.backend.model.dto.PhraseDTO;
import com.leanLearn.backend.model.entity.PhraseLine;
import com.leanLearn.backend.model.dto.PhraseLineDTO;
import com.leanLearn.backend.model.dto.PhraseLineRequest;
import com.leanLearn.backend.model.dto.PhraseRequest;
import com.leanLearn.backend.model.entity.Practicable;
import com.leanLearn.backend.model.entity.Tag;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.repository.LevelChangeRepository;
import com.leanLearn.backend.repository.PhraseRepository;
import com.leanLearn.backend.repository.TagRepository;
import com.leanLearn.backend.repository.VociRepository;

class PhraseServiceTest {

    private static final Instant LONG_AGO = Instant.parse("2020-01-01T00:00:00Z");

    private final PhraseRepository phraseRepository = mock(PhraseRepository.class);
    private final LevelChangeRepository levelChangeRepository = mock(LevelChangeRepository.class);
    private final TagRepository tagRepository = mock(TagRepository.class);
    private final PhraseService phraseService =
            new PhraseService(phraseRepository, new LevelService(levelChangeRepository),
                    new TagService(tagRepository, mock(VociRepository.class), phraseRepository));

    @BeforeEach
    void saveReturnsArgument() {
        when(phraseRepository.save(any(Phrase.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(tagRepository.save(any(Tag.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    /** tags of u1 with these names, equal to those the service makes, see Tag */
    private static Set<Tag> tags(String... names) {
        return Stream.of(names).map(name -> new Tag("u1", name)).collect(Collectors.toSet());
    }

    /** "Kiitos!" at the given level, found as phrase "1" of u1 */
    private Phrase phraseAtLevel(int level) {
        Phrase phrase = new Phrase("u1", null, List.of(new PhraseLine(null, "Kiitos!", "Thanks!")), LONG_AGO);
        phrase.setLevel(level, LONG_AGO);
        when(phraseRepository.findByIdAndUserId("1", "u1")).thenReturn(Optional.of(phrase));
        return phrase;
    }

    private static PhraseRequest scene() {
        return new PhraseRequest(" At the café ", List.of(
                new PhraseLineRequest(" Liisa ", " Mitä saisi olla? ", " What would you like? "),
                new PhraseLineRequest("Matti", "Kahvi, kiitos.", "A coffee, please.")));
    }

    @Test
    void getAllReturnsThePhrasesOfTheUser() {
        Phrase phrase = phraseAtLevel(1);
        when(phraseRepository.findByUserIdOrderByCreatedAtDesc("u1")).thenReturn(List.of(phrase));

        List<PhraseDTO> phrases = phraseService.getAll("u1");

        assertEquals(1, phrases.size());
        assertEquals(List.of(new PhraseLineDTO(null, "Kiitos!", "Thanks!")), phrases.getFirst().lines());
    }

    @Test
    void createStoresAPlainPhraseAtLevelOneAndRecordsIt() {
        Instant before = Instant.now();

        PhraseDTO created = phraseService.create("u1", new PhraseRequest(" Kiitos! ", " Thanks! "));

        assertNull(created.title());
        assertEquals(List.of(new PhraseLineDTO(null, "Kiitos!", "Thanks!")), created.lines());
        assertEquals(Practicable.MIN_LEVEL, created.level());
        assertFalse(created.createdAt().isBefore(before));
        assertEquals(created.createdAt(), created.levelChangedAt());
        verify(phraseRepository).save(argThat(phrase -> "u1".equals(phrase.getUserId())));
        verify(levelChangeRepository).save(argThat(change -> change.getLevel() == Practicable.MIN_LEVEL
                && change.getVociId() == null && change.getChangedAt().equals(created.createdAt())));
    }

    @Test
    void createKeepsTheStrippedTitleAndLinesOfASceneInOrder() {
        PhraseDTO created = phraseService.create("u1", scene());

        assertEquals("At the café", created.title());
        assertEquals(List.of(new PhraseLineDTO("Liisa", "Mitä saisi olla?", "What would you like?"),
                new PhraseLineDTO("Matti", "Kahvi, kiitos.", "A coffee, please.")), created.lines());
    }

    @Test
    void updateReplacesTitleAndLinesAndKeepsTheLevel() {
        Phrase phrase = phraseAtLevel(3);

        PhraseDTO updated = phraseService.update("u1", "1", scene());

        assertEquals("At the café", updated.title());
        assertEquals(2, phrase.getLines().size());
        assertEquals("Liisa", phrase.getLines().getFirst().getSpeaker());
        assertEquals(3, updated.level());
        assertEquals(LONG_AGO, updated.levelChangedAt());
        verify(levelChangeRepository, never()).save(any());
    }

    @Test
    void updateWithABlankTitleClearsIt() {
        Phrase phrase = phraseAtLevel(1);
        phrase.setContent("old", List.copyOf(phrase.getLines()));

        PhraseDTO updated = phraseService.update("u1", "1",
                new PhraseRequest("  ", List.of(new PhraseLineRequest("Kiitos!", "Thanks!"))));

        assertNull(updated.title());
        assertNull(phrase.getTitle());
    }

    @Test
    void createStoresTheNormalisedTagsAndReturnsThemSorted() {
        PhraseDTO created = phraseService.create("u1", new PhraseRequest(null,
                List.of(new PhraseLineRequest("Hyvää ruokahalua!", "Enjoy your meal!")),
                List.of("Food ", "café", "FOOD")));

        assertEquals(List.of("café", "food"), created.tags());
        verify(phraseRepository).save(argThat(phrase -> phrase.getTags().equals(tags("café", "food"))));
    }

    @Test
    void updateReplacesTheTagsAndWithoutTagsRemovesThem() {
        Phrase phrase = phraseAtLevel(1);
        phrase.setTags(tags("old"));

        PhraseDTO updated = phraseService.update("u1", "1",
                new PhraseRequest(null, List.of(new PhraseLineRequest("Kiitos!", "Thanks!")), List.of("manners")));

        assertEquals(List.of("manners"), updated.tags());
        assertEquals(tags("manners"), phrase.getTags());

        assertEquals(List.of(), phraseService.update("u1", "1", new PhraseRequest("Kiitos!", "Thanks!")).tags());
        assertTrue(phrase.getTags().isEmpty());
    }

    @Test
    void updateAndDeleteDeleteTheTagsNoWordOrPhraseHasAnyMore() {
        phraseAtLevel(1).setTags(tags("old"));

        phraseService.update("u1", "1", new PhraseRequest("Kiitos!", "Thanks!"));
        phraseService.delete("u1", "1");

        verify(tagRepository, times(2)).deleteUnusedByUserId("u1");
    }

    @Test
    void createSharesTheUsersExistingTag() {
        Tag food = new Tag("u1", "food");
        when(tagRepository.findByUserIdAndNameIn("u1", List.of("food"))).thenReturn(List.of(food));

        phraseService.create("u1", new PhraseRequest(null, List.of(new PhraseLineRequest("Hei", "Hi")),
                List.of("food")));

        verify(tagRepository, never()).save(any(Tag.class));
        verify(phraseRepository).save(argThat(phrase -> phrase.getTags().iterator().next() == food));
    }

    @Test
    void deleteRemovesOwnPhrase() {
        Phrase phrase = phraseAtLevel(1);

        phraseService.delete("u1", "1");

        verify(phraseRepository).delete(phrase);
    }

    @Test
    void anotherUsersPhraseIsNotFound() {
        phraseAtLevel(1);
        when(phraseRepository.findByIdAndUserId("1", "u2")).thenReturn(Optional.empty());

        for (Runnable call : List.<Runnable>of(
                () -> phraseService.update("u2", "1", new PhraseRequest("Hei", "Hi")),
                () -> phraseService.delete("u2", "1"),
                () -> phraseService.practice("u2", "1", PracticeResult.KNOWN))) {
            ResponseStatusException e = assertThrows(ResponseStatusException.class, call::run);
            assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
        }

        verify(phraseRepository, never()).save(any());
        verify(phraseRepository, never()).delete(any());
        verify(levelChangeRepository, never()).save(any());
    }

    @Test
    void knownMovesUpOneLevelRecordsAndSavesIt() {
        Phrase phrase = phraseAtLevel(2);

        PhraseDTO practiced = phraseService.practice("u1", "1", PracticeResult.KNOWN);

        assertEquals(3, practiced.level());
        assertTrue(practiced.levelChangedAt().isAfter(LONG_AGO));
        verify(levelChangeRepository).save(argThat(change -> change.getLevel() == 3 && change.getVociId() == null));
        verify(phraseRepository).save(phrase);
    }

    @Test
    void stayKeepsLevelStampsTimeAndSavesWithoutRecording() {
        Phrase phrase = phraseAtLevel(3);

        PhraseDTO practiced = phraseService.practice("u1", "1", PracticeResult.STAY);

        assertEquals(3, practiced.level());
        assertTrue(practiced.levelChangedAt().isAfter(LONG_AGO));
        verify(phraseRepository).save(phrase);
        verify(levelChangeRepository, never()).save(any());
    }
}
