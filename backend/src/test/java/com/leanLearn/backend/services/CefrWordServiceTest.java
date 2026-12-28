package com.leanLearn.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.leanLearn.backend.model.dto.CefrLevelDTO;
import com.leanLearn.backend.model.entity.CefrWord;
import com.leanLearn.backend.model.dto.CefrWordDTO;
import com.leanLearn.backend.model.entity.Grammar;
import com.leanLearn.backend.model.dto.GrammarDTO;
import com.leanLearn.backend.model.entity.Translation;
import com.leanLearn.backend.model.dto.TranslationDTO;
import com.leanLearn.backend.repository.CefrWordRepository;

class CefrWordServiceTest {

    private static final GrammarDTO TALO = new GrammarDTO(1, null, null, null, "talon", "taloa", "taloja");

    private final CefrWordRepository repository = mock(CefrWordRepository.class);
    private final CefrWordService service = new CefrWordService(repository);

    @Test
    void levelsReturnsTheCountsOfTheRepository() {
        List<CefrLevelDTO> levels = List.of(new CefrLevelDTO("A1", 2), new CefrLevelDTO("A2", 1));
        when(repository.countByLevel()).thenReturn(levels);

        assertEquals(levels, service.levels());
    }

    @Test
    void wordsMapsTheListOfALevelWithItsGrammarAndTranslationsInOrder() {
        when(repository.findByLevelOrderByPosition("A1")).thenReturn(List.of(
                new CefrWord("w0", "A1", 0, "iso", "adj", null, null,
                        List.of(new Translation("big"), new Translation("large"))),
                new CefrWord("w1", "A1", 1, "talo", "noun", "/ˈtɑlo/", Grammar.from(TALO),
                        List.of(new Translation("house")))));

        assertEquals(List.of(
                new CefrWordDTO("w0", "iso", "adj", null, null,
                        List.of(new TranslationDTO("big"), new TranslationDTO("large"))),
                new CefrWordDTO("w1", "talo", "noun", "/ˈtɑlo/", TALO, List.of(new TranslationDTO("house")))),
                service.words("A1"));
    }

    @Test
    void wordsOfALevelWithoutAListIsEmpty() {
        when(repository.findByLevelOrderByPosition("C2")).thenReturn(List.of());

        assertEquals(List.of(), service.words("C2"));
    }
}
