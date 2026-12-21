package com.leanLearn.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import com.leanLearn.backend.model.entity.LevelChange;
import com.leanLearn.backend.model.entity.Phrase;
import com.leanLearn.backend.model.entity.PhraseLine;
import com.leanLearn.backend.model.entity.Practicable;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.entity.Translation;
import com.leanLearn.backend.model.entity.Voci;
import com.leanLearn.backend.repository.LevelChangeRepository;

class LevelServiceTest {

    private static final Instant LONG_AGO = Instant.parse("2020-01-01T00:00:00Z");

    private final LevelChangeRepository levelChangeRepository = mock(LevelChangeRepository.class);
    private final LevelService levelService = new LevelService(levelChangeRepository);

    private static Phrase phraseAtLevel(int level) {
        Phrase phrase = new Phrase("u1", null, List.of(new PhraseLine(null, "Kiitos!", "Thanks!")), LONG_AGO);
        phrase.setLevel(level, LONG_AGO);
        ReflectionTestUtils.setField(phrase, "id", "p1"); // as if saved
        return phrase;
    }

    @Test
    void nextLevelMovesUpOneAtMostToTheTopStaysOrResets() {
        assertEquals(2, PracticeResult.KNOWN.nextLevel(1));
        assertEquals(Practicable.MAX_LEVEL, PracticeResult.KNOWN.nextLevel(Practicable.MAX_LEVEL));
        assertEquals(3, PracticeResult.STAY.nextLevel(3));
        assertEquals(Practicable.MIN_LEVEL, PracticeResult.RESET.nextLevel(3));
    }

    @Test
    void recordFirstRecordsTheLevelOfAPhraseAsAPhraseChange() {
        Phrase phrase = phraseAtLevel(Practicable.MIN_LEVEL);

        levelService.recordFirst(phrase, LONG_AGO);

        ArgumentCaptor<LevelChange> saved = ArgumentCaptor.forClass(LevelChange.class);
        verify(levelChangeRepository).save(saved.capture());
        assertEquals(Practicable.MIN_LEVEL, saved.getValue().getLevel());
        assertEquals(LONG_AGO, saved.getValue().getChangedAt());
        assertEquals("p1", saved.getValue().getPhraseId());
        assertNull(saved.getValue().getVociId());
    }

    @Test
    void recordFirstRecordsTheLevelOfAWord() {
        Voci voci = new Voci("u1", "talo", null, List.of(new Translation("house")), List.of(), LONG_AGO);
        ReflectionTestUtils.setField(voci, "id", "v1");

        levelService.recordFirst(voci, LONG_AGO);

        verify(levelChangeRepository).save(argThat(change -> change.getLevel() == Practicable.MIN_LEVEL
                && "v1".equals(change.getVociId()) && change.getPhraseId() == null));
    }

    @Test
    void knownMovesUpOneLevelStampsTheTimeAndRecordsIt() {
        Phrase phrase = phraseAtLevel(2);

        assertTrue(levelService.practice(phrase, PracticeResult.KNOWN));

        assertEquals(3, phrase.getLevel());
        assertTrue(phrase.getLevelChangedAt().isAfter(LONG_AGO));
        verify(levelChangeRepository).save(argThat(change ->
                change.getLevel() == 3 && change.getChangedAt().equals(phrase.getLevelChangedAt())));
    }

    @Test
    void knownAtTheTopLevelStampsTheTimeButRecordsNothing() {
        Phrase phrase = phraseAtLevel(Practicable.MAX_LEVEL);

        assertTrue(levelService.practice(phrase, PracticeResult.KNOWN));

        assertEquals(Practicable.MAX_LEVEL, phrase.getLevel());
        assertTrue(phrase.getLevelChangedAt().isAfter(LONG_AGO));
        verify(levelChangeRepository, never()).save(any());
    }

    @Test
    void resetGoesBackToTheFirstLevelAndRecordsIt() {
        Phrase phrase = phraseAtLevel(3);

        assertTrue(levelService.practice(phrase, PracticeResult.RESET));

        assertEquals(Practicable.MIN_LEVEL, phrase.getLevel());
        verify(levelChangeRepository).save(argThat(change -> change.getLevel() == Practicable.MIN_LEVEL));
    }

    @Test
    void resetAtTheFirstLevelRecordsNothing() {
        Phrase phrase = phraseAtLevel(Practicable.MIN_LEVEL);

        assertTrue(levelService.practice(phrase, PracticeResult.RESET));

        assertTrue(phrase.getLevelChangedAt().isAfter(LONG_AGO));
        verify(levelChangeRepository, never()).save(any());
    }

    @Test
    void stayChangesNothing() {
        Phrase phrase = phraseAtLevel(3);

        assertFalse(levelService.practice(phrase, PracticeResult.STAY));

        assertEquals(3, phrase.getLevel());
        assertEquals(LONG_AGO, phrase.getLevelChangedAt());
        verify(levelChangeRepository, never()).save(any());
    }
}
