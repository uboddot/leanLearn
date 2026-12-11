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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.GrammarDTO;
import com.leanLearn.backend.model.LevelChangeDTO;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.Translation;
import com.leanLearn.backend.model.TranslationDTO;
import com.leanLearn.backend.model.TranslationRequest;
import com.leanLearn.backend.model.Voci;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.model.VociLevelChange;
import com.leanLearn.backend.model.VociRequest;
import com.leanLearn.backend.repository.VociLevelChangeRepository;
import com.leanLearn.backend.repository.VociRepository;

class VociServiceTest {

    private static final Instant LONG_AGO = Instant.parse("2020-01-01T00:00:00Z");

    private final VociRepository vociRepository = mock(VociRepository.class);
    private final VociLevelChangeRepository levelChangeRepository = mock(VociLevelChangeRepository.class);
    private final VociService vociService = new VociService(vociRepository, levelChangeRepository);

    @BeforeEach
    void saveReturnsArgument() {
        when(vociRepository.save(any(Voci.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    private static Voci danke() {
        return new Voci("u1", "danke", null, List.of(new Translation("kiitos")), List.of(), LONG_AGO);
    }

    private Voci wordAtLevel(int level) {
        Voci voci = danke();
        voci.setLevel(level, LONG_AGO);
        when(vociRepository.findByIdAndUserId("1", "u1")).thenReturn(Optional.of(voci));
        return voci;
    }

    private static VociRequest withExamples(List<String> examples) {
        return new VociRequest("danke", null, List.of(new TranslationRequest("kiitos")), examples);
    }

    private static VociRequest withTranslations(String pos, String... translations) {
        return new VociRequest("talo", pos, Stream.of(translations).map(TranslationRequest::new).toList(), null);
    }

    private static List<String> texts(VociDTO voci) {
        return voci.translations().stream().map(TranslationDTO::text).toList();
    }

    @Test
    void getAllReturnsTheWordsOfTheUser() {
        when(vociRepository.findByUserIdOrderByOriginalAsc("u1")).thenReturn(List.of(danke()));

        List<VociDTO> words = vociService.getAll("u1");

        assertEquals(1, words.size());
        assertEquals("danke", words.getFirst().original());
        assertEquals(List.of("kiitos"), texts(words.getFirst()));
    }

    @Test
    void createKeepsTheStrippedTranslationsInOrderAndThePos() {
        VociDTO created = vociService.create("u1", withTranslations(" noun ", " house ", "building", " home"));

        assertEquals(List.of("house", "building", "home"), texts(created));
        assertEquals("noun", created.pos());
    }

    @Test
    void createWithBlankPosStoresNone() {
        VociDTO created = vociService.create("u1", withTranslations("  ", "house"));

        assertNull(created.pos());
    }

    @Test
    void updateStoresTheTranslationsInTheirNewOrder() {
        Voci voci = wordAtLevel(2);
        voci.setText("talo", "noun", List.of(new Translation("house"), new Translation("building")), List.of());

        VociDTO updated = vociService.update("u1", "1", withTranslations("noun", "building", "house"));

        assertEquals(List.of("building", "house"), texts(updated));
        assertEquals(List.of("building", "house"), voci.getTranslations().stream().map(Translation::getText).toList());
        assertEquals(2, updated.level());
    }

    @Test
    void updateCanRemoveTranslationsAndThePos() {
        Voci voci = wordAtLevel(1);
        voci.setText("talo", "noun", List.of(new Translation("house"), new Translation("building")), List.of());

        VociDTO updated = vociService.update("u1", "1", withTranslations(null, "house"));

        assertEquals(List.of("house"), texts(updated));
        assertNull(updated.pos());
    }

    @Test
    void createStripsValuesAndStartsAtLevelOne() {
        Instant before = Instant.now();

        VociDTO created = vociService.create("u1", new VociRequest("  danke ", " kiitos  "));

        assertEquals("danke", created.original());
        assertEquals(List.of(new TranslationDTO("kiitos")), created.translations());
        assertEquals(Voci.MIN_LEVEL, created.level());
        assertFalse(created.levelChangedAt().isBefore(before));
    }

    @Test
    void createSetsTheOwner() {
        vociService.create("u1", new VociRequest("danke", "kiitos"));

        verify(vociRepository).save(argThat(v -> "u1".equals(v.getUserId())));
    }

    @Test
    void updateStripsValuesAndKeepsLevel() {
        wordAtLevel(3);

        VociDTO updated = vociService.update("u1", "1", new VociRequest(" Danke ", " kiitos paljon "));

        assertEquals("Danke", updated.original());
        assertEquals(List.of(new TranslationDTO("kiitos paljon")), updated.translations());
        assertEquals(3, updated.level());
        assertEquals(LONG_AGO, updated.levelChangedAt());
    }

    @Test
    void createKeepsTheStrippedExamplesInOrder() {
        VociDTO created = vociService.create("u1",
                withExamples(List.of(" Danke schön! ", "Nein, danke.")));

        assertEquals(List.of("Danke schön!", "Nein, danke."), created.examples());
    }

    @Test
    void updateReplacesTheExamples() {
        Voci voci = wordAtLevel(1);
        voci.setText("danke", null, List.of(new Translation("kiitos")), List.of("old one", "old two"));

        VociDTO updated = vociService.update("u1", "1", withExamples(List.of(" new ")));

        assertEquals(List.of("new"), updated.examples());
        assertEquals(List.of("new"), voci.getExamples());
    }

    @Test
    void updateWithoutExamplesRemovesThem() {
        Voci voci = wordAtLevel(1);
        voci.setText("danke", null, List.of(new Translation("kiitos")), List.of("old one"));

        VociDTO updated = vociService.update("u1", "1", withExamples(null));

        assertEquals(List.of(), updated.examples());
    }

    @Test
    void updateThrowsNotFoundForForeignWord() {
        when(vociRepository.findByIdAndUserId("1", "u2")).thenReturn(Optional.empty());

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> vociService.update("u2", "1", new VociRequest("danke", "kiitos")));

        assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
        verify(vociRepository, never()).save(any());
    }

    @Test
    void deleteRemovesOwnWord() {
        Voci voci = wordAtLevel(1);

        vociService.delete("u1", "1");

        verify(vociRepository).delete(voci);
    }

    @Test
    void deleteThrowsNotFoundForUnknownOrForeignWord() {
        when(vociRepository.findByIdAndUserId("1", "u2")).thenReturn(Optional.empty());

        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> vociService.delete("u2", "1"));

        assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
        verify(vociRepository, never()).delete(any());
    }

    @Test
    void knownMovesUpOneLevelAndStampsTime() {
        wordAtLevel(2);

        VociDTO practiced = vociService.practice("u1", "1", PracticeResult.KNOWN);

        assertEquals(3, practiced.level());
        assertTrue(practiced.levelChangedAt().isAfter(LONG_AGO));
    }

    @Test
    void knownStaysAtMaxLevel() {
        wordAtLevel(Voci.MAX_LEVEL);

        VociDTO practiced = vociService.practice("u1", "1", PracticeResult.KNOWN);

        assertEquals(Voci.MAX_LEVEL, practiced.level());
        assertTrue(practiced.levelChangedAt().isAfter(LONG_AGO));
    }

    @Test
    void resetGoesBackToLevelOne() {
        wordAtLevel(3);

        VociDTO practiced = vociService.practice("u1", "1", PracticeResult.RESET);

        assertEquals(Voci.MIN_LEVEL, practiced.level());
        assertTrue(practiced.levelChangedAt().isAfter(LONG_AGO));
    }

    @Test
    void stayKeepsLevelAndTime() {
        wordAtLevel(3);

        VociDTO practiced = vociService.practice("u1", "1", PracticeResult.STAY);

        assertEquals(3, practiced.level());
        assertEquals(LONG_AGO, practiced.levelChangedAt());
        verify(vociRepository, never()).save(any());
    }

    @Test
    void createRecordsLevelOneAtTheTimeItWasAdded() {
        VociDTO created = vociService.create("u1", new VociRequest("danke", "kiitos"));

        assertEquals(created.levelChangedAt(), created.createdAt());
        verify(levelChangeRepository).save(argThat(change ->
                change.getLevel() == Voci.MIN_LEVEL && change.getChangedAt().equals(created.createdAt())));
    }

    @Test
    void knownRecordsTheNewLevel() {
        wordAtLevel(2);

        VociDTO practiced = vociService.practice("u1", "1", PracticeResult.KNOWN);

        verify(levelChangeRepository).save(argThat(change ->
                change.getLevel() == 3 && change.getChangedAt().equals(practiced.levelChangedAt())));
    }

    @Test
    void resetRecordsLevelOne() {
        wordAtLevel(3);

        vociService.practice("u1", "1", PracticeResult.RESET);

        verify(levelChangeRepository).save(argThat(change -> change.getLevel() == Voci.MIN_LEVEL));
    }

    @Test
    void resetAtLevelOneRecordsNothing() {
        wordAtLevel(Voci.MIN_LEVEL);

        vociService.practice("u1", "1", PracticeResult.RESET);

        verify(levelChangeRepository, never()).save(any());
    }

    @Test
    void knownAtMaxLevelAndStayRecordNothing() {
        wordAtLevel(Voci.MAX_LEVEL);

        vociService.practice("u1", "1", PracticeResult.KNOWN);
        vociService.practice("u1", "1", PracticeResult.STAY);

        verify(levelChangeRepository, never()).save(any());
    }

    @Test
    void getLevelChangesReturnsTheHistoryOfTheUsersWords() {
        when(levelChangeRepository.findByUserId("u1"))
                .thenReturn(List.of(new VociLevelChange("1", 1, LONG_AGO), new VociLevelChange("1", 2, LONG_AGO)));

        List<LevelChangeDTO> changes = vociService.getLevelChanges("u1");

        assertEquals(List.of(new LevelChangeDTO("1", 1, LONG_AGO), new LevelChangeDTO("1", 2, LONG_AGO)), changes);
    }

    @Test
    void practiceThrowsNotFoundForForeignWord() {
        when(vociRepository.findByIdAndUserId("1", "u2")).thenReturn(Optional.empty());

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> vociService.practice("u2", "1", PracticeResult.KNOWN));

        assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
    }

    private static final GrammarDTO TALO_GRAMMAR = new GrammarDTO(1, null, null, null, "talon", "taloa", "taloja");

    private static VociRequest fromDictionary(GrammarDTO grammar, TranslationRequest... translations) {
        return new VociRequest("talo", "noun", List.of(translations), List.of(), " /ˈtɑlo/ ", grammar);
    }

    @Test
    void createStoresIpaGrammarAndTheNotesAndLabelsOfTheTranslations() {
        VociDTO created = vociService.create("u1", fromDictionary(TALO_GRAMMAR,
                new TranslationRequest(" house ", " building ", List.of("informal", " colloquial ")),
                new TranslationRequest("home", "  ", null)));

        assertEquals("/ˈtɑlo/", created.ipa());
        assertEquals(TALO_GRAMMAR, created.grammar());
        assertEquals(List.of(new TranslationDTO("house", "building", List.of("informal", "colloquial")),
                new TranslationDTO("home", null, List.of())), created.translations());
    }

    @Test
    void updateReplacesOrClearsIpaAndGrammar() {
        Voci voci = wordAtLevel(2);

        VociDTO filled = vociService.update("u1", "1", fromDictionary(TALO_GRAMMAR, new TranslationRequest("house")));
        assertEquals(TALO_GRAMMAR, filled.grammar());
        assertEquals("/ˈtɑlo/", voci.getIpa());

        VociDTO cleared = vociService.update("u1", "1", withTranslations("noun", "house"));
        assertNull(cleared.ipa());
        assertNull(cleared.grammar());
        assertNull(voci.getGrammar());
        assertEquals(2, cleared.level());
    }

    @Test
    void grammarThatKnowsNothingIsStoredAsNone() {
        VociDTO created = vociService.create("u1", fromDictionary(new GrammarDTO(null, null, " ", null, null, null, null),
                new TranslationRequest("house")));

        assertNull(created.grammar());
    }
}
