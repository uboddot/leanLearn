package com.leanLearn.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

import com.leanLearn.backend.model.entity.Tag;
import com.leanLearn.backend.model.dto.TagCount;
import com.leanLearn.backend.model.dto.TagDTO;
import com.leanLearn.backend.repository.PhraseRepository;
import com.leanLearn.backend.repository.TagRepository;
import com.leanLearn.backend.repository.VociRepository;

class TagServiceTest {

    private final TagRepository tagRepository = mock(TagRepository.class);
    private final VociRepository vociRepository = mock(VociRepository.class);
    private final PhraseRepository phraseRepository = mock(PhraseRepository.class);
    private final TagService tagService = new TagService(tagRepository, vociRepository, phraseRepository);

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

    @Test
    void resolveReturnsTheUsersTagsAndCreatesTheMissingOnes() {
        Tag food = new Tag("u1", "food");
        when(tagRepository.findByUserIdAndNameIn("u1", List.of("food", "work"))).thenReturn(List.of(food));
        when(tagRepository.save(any(Tag.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Set<Tag> tags = tagService.resolve("u1", List.of("food", "work"));

        assertEquals(Set.of(new Tag("u1", "food"), new Tag("u1", "work")), tags);
        assertSame(food, tags.stream().filter(tag -> tag.getName().equals("food")).findFirst().orElseThrow());
        verify(tagRepository).save(new Tag("u1", "work"));
        verify(tagRepository, never()).save(food);
    }

    @Test
    void resolveWithoutNamesQueriesNothing() {
        assertTrue(tagService.resolve("u1", List.of()).isEmpty());

        verifyNoInteractions(tagRepository);
    }

    @Test
    void tagsAreEqualByUserAndName() {
        assertEquals(new Tag("u1", "food"), new Tag("u1", "food"));
        assertTrue(!new Tag("u1", "food").equals(new Tag("u2", "food")));
        assertTrue(!new Tag("u1", "food").equals(new Tag("u1", "work")));
    }

    @Test
    void deleteUnusedDeletesTheUsersTagsWithoutWordsAndPhrases() {
        tagService.deleteUnused("u1");

        verify(tagRepository).deleteUnusedByUserId("u1");
    }
}
