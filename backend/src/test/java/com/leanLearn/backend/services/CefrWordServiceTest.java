package com.leanLearn.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.leanLearn.backend.model.CefrLevelDTO;
import com.leanLearn.backend.model.CefrWord;
import com.leanLearn.backend.model.CefrWordDTO;
import com.leanLearn.backend.model.Translation;
import com.leanLearn.backend.model.TranslationDTO;
import com.leanLearn.backend.repository.CefrWordRepository;

class CefrWordServiceTest {

    private final CefrWordRepository repository = mock(CefrWordRepository.class);
    private final CefrWordService service = new CefrWordService(repository);

    @Test
    void levelsReturnsTheCountsOfTheRepository() {
        List<CefrLevelDTO> levels = List.of(new CefrLevelDTO("A1", 2), new CefrLevelDTO("A2", 1));
        when(repository.countByLevel()).thenReturn(levels);

        assertEquals(levels, service.levels());
    }

    @Test
    void wordsMapsTheListOfALevelWithItsTranslationsInOrder() {
        when(repository.findByLevelOrderByPosition("A1")).thenReturn(List.of(
                new CefrWord("w0", "A1", 0, "iso", "adj", List.of(new Translation("big"), new Translation("large"))),
                new CefrWord("w1", "A1", 1, "talo", "noun", List.of(new Translation("house")))));

        assertEquals(List.of(
                new CefrWordDTO("w0", "iso", "adj", List.of(new TranslationDTO("big"), new TranslationDTO("large"))),
                new CefrWordDTO("w1", "talo", "noun", List.of(new TranslationDTO("house")))),
                service.words("A1"));
    }

    @Test
    void wordsOfALevelWithoutAListIsEmpty() {
        when(repository.findByLevelOrderByPosition("C2")).thenReturn(List.of());

        assertEquals(List.of(), service.words("C2"));
    }
}
