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
import java.util.stream.IntStream;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.entity.Grammar;
import com.leanLearn.backend.model.dto.GrammarDTO;
import com.leanLearn.backend.model.entity.LevelChange;
import com.leanLearn.backend.model.dto.LevelChangeDTO;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.dto.SplitDTO;
import com.leanLearn.backend.model.entity.Tag;
import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.model.entity.Translation;
import com.leanLearn.backend.model.dto.TranslationDTO;
import com.leanLearn.backend.model.dto.TranslationRequest;
import com.leanLearn.backend.model.entity.Voci;
import com.leanLearn.backend.model.dto.VociDTO;
import com.leanLearn.backend.model.dto.VociRequest;
import com.leanLearn.backend.repository.LevelChangeRepository;
import com.leanLearn.backend.repository.PhraseRepository;
import com.leanLearn.backend.repository.TagRepository;
import com.leanLearn.backend.repository.VociRepository;

class VociServiceTest {

    private static final Instant LONG_AGO = Instant.parse("2020-01-01T00:00:00Z");

    private final VociRepository vociRepository = mock(VociRepository.class);
    private final LevelChangeRepository levelChangeRepository = mock(LevelChangeRepository.class);
    private final TagRepository tagRepository = mock(TagRepository.class);
    private final VociService vociService =
            new VociService(vociRepository, levelChangeRepository, new LevelService(levelChangeRepository),
                    new TagService(tagRepository, vociRepository, mock(PhraseRepository.class)));

    @BeforeEach
    void saveReturnsArgument() {
        when(vociRepository.save(any(Voci.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(tagRepository.save(any(Tag.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    /** tags of u1 with these names, equal to those the service makes, see Tag */
    private static Set<Tag> tags(String... names) {
        return Stream.of(names).map(name -> new Tag("u1", name)).collect(Collectors.toSet());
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
    void stayKeepsLevelStampsTimeAndSaves() {
        Voci voci = wordAtLevel(3);

        VociDTO practiced = vociService.practice("u1", "1", PracticeResult.STAY);

        assertEquals(3, practiced.level());
        assertTrue(practiced.levelChangedAt().isAfter(LONG_AGO));
        verify(vociRepository).save(voci);
    }

    @Test
    void createRecordsLevelOneAtTheTimeItWasAdded() {
        VociDTO created = vociService.create("u1", new VociRequest("danke", "kiitos"));

        assertEquals(created.levelChangedAt(), created.createdAt());
        verify(levelChangeRepository).save(argThat(change ->
                change.getLevel() == Voci.MIN_LEVEL && change.getChangedAt().equals(created.createdAt())));
    }

    @Test
    void knownRecordsTheNewLevelOfTheWordAndSavesIt() {
        Voci voci = wordAtLevel(2);

        VociDTO practiced = vociService.practice("u1", "1", PracticeResult.KNOWN);

        verify(levelChangeRepository).save(argThat(change -> change.getLevel() == 3 && change.getPhraseId() == null
                && change.getChangedAt().equals(practiced.levelChangedAt())));
        verify(vociRepository).save(voci);
    }

    @Test
    void stayRecordsNothing() {
        wordAtLevel(2);

        vociService.practice("u1", "1", PracticeResult.STAY);

        verify(levelChangeRepository, never()).save(any());
    }

    @Test
    void getLevelChangesReturnsTheHistoryOfTheUsersWords() {
        when(levelChangeRepository.findVociChangesByUserId("u1"))
                .thenReturn(List.of(LevelChange.forVoci("1", 1, LONG_AGO), LevelChange.forVoci("1", 2, LONG_AGO)));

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

    @Test
    void createMakesAWordWhoseOriginalExistsItsLastSense() {
        when(vociRepository.nextSensePosition("u1", "talo")).thenReturn(2);

        assertEquals(2, vociService.create("u1", withTranslations("noun", "house")).sensePosition());
    }

    /** abc -> d, e, f at level 3, with an example, IPA and grammar; found as word "1" of u1 */
    private Voci abc() {
        Voci voci = new Voci("u1", "abc", "noun",
                List.of(new Translation("d"), new Translation("e", "a note", List.of("rare")), new Translation("f")),
                List.of("Abc on d."), LONG_AGO);
        voci.setDictionaryInfo("/abc/", Grammar.from(TALO_GRAMMAR));
        voci.setLevel(3, LONG_AGO);
        when(vociRepository.findLockedByIdAndUserId("1", "u1")).thenReturn(Optional.of(voci));
        when(vociRepository.nextSensePosition("u1", "abc")).thenReturn(1);
        return voci;
    }

    @Test
    void splitMovesTheChosenTranslationsToANewSenseWithTheSameLevelAndDictionaryInfo() {
        Voci source = abc();

        SplitDTO result = vociService.split("u1", "1", List.of(2, 1, 2));

        assertEquals(List.of("d"), texts(result.source()));
        assertEquals(List.of("Abc on d."), result.source().examples());
        VociDTO created = result.created();
        assertEquals(List.of("e", "f"), texts(created)); // in their order, a repeat counts once
        assertEquals(new TranslationDTO("e", "a note", List.of("rare")), created.translations().getFirst());
        assertEquals("abc", created.original());
        assertEquals("noun", created.pos());
        assertEquals("/abc/", created.ipa());
        assertEquals(TALO_GRAMMAR, created.grammar());
        assertEquals(List.of(), created.examples());
        assertEquals(3, created.level());
        assertEquals(LONG_AGO, created.levelChangedAt());
        assertEquals(1, created.sensePosition());
        assertEquals(List.of("d"), source.getTranslations().stream().map(Translation::getText).toList());
        verify(levelChangeRepository).save(argThat(change -> change.getLevel() == 3));
    }

    @Test
    void splitRejectsPositionsWithoutATranslationOrMovingEveryOne() {
        Voci source = abc();

        for (List<Integer> positions : List.of(List.of(3), List.of(-1), List.of(0, 1, 2), List.of(2, 0, 1, 1))) {
            ResponseStatusException e = assertThrows(ResponseStatusException.class,
                    () -> vociService.split("u1", "1", positions));
            assertEquals(HttpStatus.BAD_REQUEST, e.getStatusCode());
        }

        assertEquals(3, source.getTranslations().size());
        verify(vociRepository, never()).save(any(Voci.class));
        verify(levelChangeRepository, never()).save(any(LevelChange.class));
    }

    @Test
    void splitOfAnotherUsersWordIsNotFound() {
        abc();

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> vociService.split("u2", "1", List.of(1)));

        assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
    }

    /** a second sense of abc -> f, x at level 1, found as word "2" of u1 */
    private Voci secondSense(String original) {
        Voci voci = new Voci("u1", original, "verb", List.of(new Translation("f"), new Translation("x")),
                List.of("Abc on x.", "Abc on d."), LONG_AGO);
        when(vociRepository.findLockedByIdAndUserId("2", "u1")).thenReturn(Optional.of(voci));
        return voci;
    }

    @Test
    void mergeAppendsWhatTheWordLacksDeletesTheOtherSenseAndKeepsTheLevel() {
        Voci voci = abc();
        Voci other = secondSense("abc");

        VociDTO merged = vociService.merge("u1", "1", "2");

        assertEquals(List.of("d", "e", "f", "x"), texts(merged));
        assertEquals(List.of("Abc on d.", "Abc on x."), merged.examples());
        assertEquals(3, merged.level());
        assertEquals("noun", merged.pos());
        assertEquals(4, voci.getTranslations().size());
        verify(vociRepository).delete(other);
    }

    @Test
    void createStoresTheNormalisedTagsAndReturnsThemSorted() {
        VociDTO created = vociService.create("u1", new VociRequest("talo", null,
                List.of(new TranslationRequest("house")), List.of(), null, null, List.of(" Home", "BUILDING", "home ")));

        assertEquals(List.of("building", "home"), created.tags());
        verify(vociRepository).save(argThat(v -> v.getTags().equals(tags("building", "home"))));
    }

    @Test
    void createWithoutTagsHasNone() {
        assertEquals(List.of(), vociService.create("u1", new VociRequest("danke", "kiitos")).tags());
    }

    @Test
    void updateReplacesTheTags() {
        Voci voci = wordAtLevel(2);
        voci.setTags(tags("old", "work"));

        VociDTO updated = vociService.update("u1", "1", new VociRequest("danke", null,
                List.of(new TranslationRequest("kiitos")), List.of(), null, null, List.of("work", "food")));

        assertEquals(List.of("food", "work"), updated.tags());
        assertEquals(tags("food", "work"), voci.getTags());
    }

    @Test
    void createReusesTheUsersExistingTagAndCreatesOnlyTheMissingOne() {
        Tag food = new Tag("u1", "food");
        when(tagRepository.findByUserIdAndNameIn("u1", List.of("food", "bakery"))).thenReturn(List.of(food));

        vociService.create("u1", new VociRequest("leipä", null, List.of(new TranslationRequest("bread")), List.of(),
                null, null, List.of("Food", "bakery")));

        verify(tagRepository).save(new Tag("u1", "bakery"));
        verify(tagRepository, never()).save(food);
        verify(vociRepository).save(argThat(v -> v.getTags().stream().anyMatch(tag -> tag == food)));
    }

    @Test
    void updateAndDeleteDeleteTheTagsNoWordOrPhraseHasAnyMore() {
        wordAtLevel(1).setTags(tags("old"));

        vociService.update("u1", "1", new VociRequest("danke", "kiitos"));
        vociService.delete("u1", "1");

        verify(tagRepository, times(2)).deleteUnusedByUserId("u1");
    }

    @Test
    void updateWithoutTagsRemovesThem() {
        Voci voci = wordAtLevel(1);
        voci.setTags(tags("work"));

        VociDTO updated = vociService.update("u1", "1", new VociRequest("danke", "kiitos"));

        assertEquals(List.of(), updated.tags());
        assertTrue(voci.getTags().isEmpty());
    }

    @Test
    void splitKeepsTheTagsOnBothSenses() {
        Voci source = abc();
        source.setTags(tags("home", "work"));

        SplitDTO result = vociService.split("u1", "1", List.of(1));

        assertEquals(List.of("home", "work"), result.source().tags());
        assertEquals(List.of("home", "work"), result.created().tags());
    }

    @Test
    void mergeUnionsTheTags() {
        Voci voci = abc();
        voci.setTags(tags("home", "work"));
        secondSense("abc").setTags(tags("work", "food"));

        VociDTO merged = vociService.merge("u1", "1", "2");

        assertEquals(List.of("food", "home", "work"), merged.tags());
        assertEquals(tags("food", "home", "work"), voci.getTags());
    }

    @Test
    void mergeRejectsMoreTagsThanAWordMayHave() {
        Voci voci = abc();
        voci.setTags(IntStream.range(0, Tags.MAX_TAGS).mapToObj(i -> new Tag("u1", "a" + i)).toList());
        secondSense("abc").setTags(tags("b"));

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> vociService.merge("u1", "1", "2"));

        assertEquals(HttpStatus.BAD_REQUEST, e.getStatusCode());
        assertEquals(Tags.MAX_TAGS, voci.getTags().size());
        verify(vociRepository, never()).delete(any(Voci.class));
    }

    @Test
    void mergeRejectsADifferentOriginalOrTheWordItself() {
        abc();
        secondSense("abd");

        for (String otherId : List.of("2", "1")) {
            ResponseStatusException e = assertThrows(ResponseStatusException.class,
                    () -> vociService.merge("u1", "1", otherId));
            assertEquals(HttpStatus.BAD_REQUEST, e.getStatusCode());
        }
        verify(vociRepository, never()).delete(any(Voci.class));
    }

    @Test
    void mergeWithAnotherUsersWordIsNotFound() {
        abc();
        Voci theirs = new Voci("u2", "abc", null, List.of(new Translation("y")), List.of(), LONG_AGO);
        when(vociRepository.findLockedByIdAndUserId("3", "u2")).thenReturn(Optional.of(theirs));

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> vociService.merge("u1", "1", "3"));

        assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
        verify(vociRepository, never()).delete(any(Voci.class));
    }

    @Test
    void mergeRejectsMoreTranslationsThanAWordMayHave() {
        abc();
        Voci many = new Voci("u1", "abc", null, Stream.iterate(0, i -> i + 1).limit(VociRequest.MAX_TRANSLATIONS - 2)
                .map(i -> new Translation("t" + i)).toList(), List.of(), LONG_AGO);
        when(vociRepository.findLockedByIdAndUserId("2", "u1")).thenReturn(Optional.of(many));

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> vociService.merge("u1", "1", "2"));

        assertEquals(HttpStatus.BAD_REQUEST, e.getStatusCode());
        verify(vociRepository, never()).delete(any(Voci.class));
    }

    @Test
    void updateToAnotherOriginalMakesTheWordItsLastSenseAndOtherwiseKeepsThePosition() {
        Voci voci = wordAtLevel(2);
        voci.setSensePosition(1);
        when(vociRepository.nextSensePosition("u1", "talo")).thenReturn(3);

        assertEquals(1, vociService.update("u1", "1", withExamples(List.of())).sensePosition()); // still danke
        assertEquals(3, vociService.update("u1", "1", withTranslations("noun", "house")).sensePosition());
    }

    @Test
    void addExampleAppendsASentenceOnceAndKeepsTheRest() {
        Voci voci = abc();

        VociDTO added = vociService.addExample("u1", "1", "Abc on e.");
        VociDTO again = vociService.addExample("u1", "1", "Abc on e.");

        assertEquals(List.of("Abc on d.", "Abc on e."), added.examples());
        assertEquals(List.of("Abc on d.", "Abc on e."), again.examples());
        assertEquals(List.of("d", "e", "f"), texts(added));
        assertEquals(3, added.level());
        assertEquals("/abc/", voci.getIpa());
    }

    @Test
    void addExampleRejectsAWordWithTheMostExamplesAndAnotherUsersWord() {
        Voci voci = abc();
        voci.setText("abc", "noun", List.copyOf(voci.getTranslations()),
                Stream.iterate(0, i -> i + 1).limit(VociRequest.MAX_EXAMPLES).map(i -> "s" + i).toList());

        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> vociService.addExample("u1", "1", "one more")).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> vociService.addExample("u2", "1", "mine")).getStatusCode());
        verify(vociRepository, never()).save(any(Voci.class));
    }
}
