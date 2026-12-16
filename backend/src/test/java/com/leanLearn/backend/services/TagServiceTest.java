package com.leanLearn.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.leanLearn.backend.model.TagCount;
import com.leanLearn.backend.model.TagDTO;
import com.leanLearn.backend.repository.PhraseRepository;
import com.leanLearn.backend.repository.VociRepository;

class TagServiceTest {

    private final VociRepository vociRepository = mock(VociRepository.class);
    private final PhraseRepository phraseRepository = mock(PhraseRepository.class);
    private final TagService tagService = new TagService(vociRepository, phraseRepository);

    @Test
    void getAllJoinsTheCountsOfWordsAndPhrasesSortedByName() {
        when(vociRepository.countTagsByUserId("u1"))
                .thenReturn(List.of(new TagCount("work", 3), new TagCount("food", 5)));
        when(phraseRepository.countTagsByUserId("u1"))
                .thenReturn(List.of(new TagCount("holiday", 2), new TagCount("food", 1)));

        assertEquals(List.of(new TagDTO("food", 5, 1), new TagDTO("holiday", 0, 2), new TagDTO("work", 3, 0)),
                tagService.getAll("u1"));
    }

    @Test
    void aUserWithoutTagsGetsNone() {
        when(vociRepository.countTagsByUserId("u2")).thenReturn(List.of());
        when(phraseRepository.countTagsByUserId("u2")).thenReturn(List.of());

        assertEquals(List.of(), tagService.getAll("u2"));
    }
}
