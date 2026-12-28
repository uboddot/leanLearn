package com.leanLearn.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.leanLearn.backend.model.dto.CefrImportDTO;
import com.leanLearn.backend.model.entity.CefrWord;
import com.leanLearn.backend.model.entity.Grammar;
import com.leanLearn.backend.model.dto.GrammarDTO;
import com.leanLearn.backend.model.entity.LevelChange;
import com.leanLearn.backend.model.entity.Tag;
import com.leanLearn.backend.model.entity.Translation;
import com.leanLearn.backend.model.entity.Voci;
import com.leanLearn.backend.repository.AppUserRepository;
import com.leanLearn.backend.repository.CefrWordRepository;
import com.leanLearn.backend.repository.LevelChangeRepository;
import com.leanLearn.backend.repository.PhraseRepository;
import com.leanLearn.backend.repository.TagRepository;
import com.leanLearn.backend.repository.VociRepository;

class CefrImportServiceTest {

    private static final Instant LONG_AGO = Instant.parse("2020-01-01T00:00:00Z");

    private final AppUserRepository appUserRepository = mock(AppUserRepository.class);
    private final CefrWordRepository cefrWordRepository = mock(CefrWordRepository.class);
    private final VociRepository vociRepository = mock(VociRepository.class);
    private final LevelChangeRepository levelChangeRepository = mock(LevelChangeRepository.class);
    private final TagRepository tagRepository = mock(TagRepository.class);
    private final CefrImportService service = new CefrImportService(appUserRepository, cefrWordRepository,
            vociRepository,
            new TagService(tagRepository, vociRepository, mock(PhraseRepository.class)),
            new LevelService(levelChangeRepository));

    /** the new words the service saved, in order */
    private final List<Voci> created = new ArrayList<>();

    @BeforeEach
    void saveReturnsArgument() {
        when(vociRepository.save(any(Voci.class))).thenAnswer(invocation -> {
            Voci voci = invocation.getArgument(0);
            if (voci.getCreatedAt().isAfter(LONG_AGO)) {
                created.add(voci);
            }
            return voci;
        });
        when(tagRepository.save(any(Tag.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    private static CefrWord listWord(int position, String original, String pos, String... translations) {
        return listWord(position, original, pos, null, null, translations);
    }

    private static CefrWord listWord(int position, String original, String pos, String ipa, GrammarDTO grammar,
            String... translations) {
        return new CefrWord("w" + position, "A1", position, original, pos, ipa, Grammar.from(grammar),
                Stream.of(translations).map(Translation::new).toList());
    }

    private void givenList(CefrWord... words) {
        when(cefrWordRepository.findByLevelOrderByPosition("A1")).thenReturn(List.of(words));
    }

    private void givenWords(Voci... words) {
        when(vociRepository.findByUserIdOrderByOriginalAsc("u1")).thenReturn(List.of(words));
    }

    private static Voci mine(String original, String pos, String... translations) {
        return new Voci("u1", original, pos, Stream.of(translations).map(Translation::new).toList(), List.of(),
                LONG_AGO);
    }

    private static List<String> texts(Voci voci) {
        return voci.getTranslations().stream().map(Translation::getText).toList();
    }

    private static Set<String> tagNames(Voci voci) {
        return voci.getTags().stream().map(Tag::getName).collect(Collectors.toSet());
    }

    private static List<String> originals(List<Voci> words) {
        return words.stream().map(Voci::getOriginal).toList();
    }

    /** the service with a random of this seed, so a test sees the same pick each run */
    private CefrImportService seeded(long seed) {
        return new CefrImportService(appUserRepository, cefrWordRepository, vociRepository,
                new TagService(tagRepository, vociRepository, mock(PhraseRepository.class)),
                new LevelService(levelChangeRepository), new Random(seed));
    }

    /** a list of n nouns, sana0 … sana(n-1) */
    private void givenNouns(int n) {
        givenList(IntStream.range(0, n).mapToObj(i -> listWord(i, "sana" + i, "noun", "word " + i))
                .toArray(CefrWord[]::new));
    }

    @Test
    void addsNewWordsOnlyAndFillsInTheOnesTheUserHas() {
        givenList(listWord(0, "talo", "noun", "house"), listWord(1, "iso", "adj", "big"),
                listWord(2, "olla", "verb", "be"), listWord(3, "syödä", "verb", "eat"));
        givenWords(mine("iso", "adj", "big"));

        CefrImportDTO result = service.importWords("u1", "A1", 2);

        assertEquals(new CefrImportDTO(2, 1), result); // iso only got the tag
        verify(appUserRepository).findLockedById("u1"); // one import per user at a time
        assertEquals(2, Set.copyOf(originals(created)).size());
        assertTrue(Set.of("talo", "olla", "syödä").containsAll(originals(created)));
        verify(levelChangeRepository, times(2)).save(any(LevelChange.class));
    }

    @Test
    void picksTheNewWordsAtRandomNotInTheListsOrder() {
        givenNouns(30);
        givenWords();

        Set<List<String>> picks = new HashSet<>();
        for (long seed = 0; seed < 5; seed++) {
            created.clear();
            assertEquals(new CefrImportDTO(3, 0), seeded(seed).importWords("u1", "A1", 3));
            picks.add(originals(created));
        }

        assertTrue(picks.size() > 1, "different picks: " + picks);
        assertFalse(picks.contains(List.of("sana0", "sana1", "sana2")), "not the first words: " + picks);
    }

    @Test
    void fillsInEveryWordTheUserHasOfTheListAlsoWhenNoneIsNew() {
        givenNouns(30);
        givenWords(mine("sana3", "noun", "word 3"), mine("sana28", "noun", "word 28"));

        assertEquals(new CefrImportDTO(1, 2), service.importWords("u1", "A1", 1));
    }

    @Test
    void addsFewerOnlyWhenFewerAreNew() {
        givenList(listWord(0, "talo", "noun", "house"), listWord(1, "iso", "adj", "big"));
        givenWords();

        assertEquals(new CefrImportDTO(2, 0), service.importWords("u1", "A1", 10));
        assertEquals(Set.of("talo", "iso"), Set.copyOf(originals(created)));
    }

    @Test
    void aNewWordIsACopyOfTheListWordAtLevelOneWithTheLevelTag() {
        givenList(listWord(0, "talo", "noun", "/ˈtɑlo/", new GrammarDTO(1, null, null, null, "talon", "taloa",
                "taloja"), "house", "building"));
        givenWords();

        service.importWords("u1", "A1", 1);

        Voci talo = created.getFirst();
        assertEquals("noun", talo.getPos());
        assertEquals("/ˈtɑlo/", talo.getIpa());
        assertEquals(new GrammarDTO(1, null, null, null, "talon", "taloa", "taloja"), talo.getGrammar().toDTO());
        assertEquals(List.of("house", "building"), texts(talo));
        assertTrue(talo.getExamples().isEmpty());
        assertEquals(1, talo.getLevel());
        assertEquals(0, talo.getSensePosition());
        assertEquals(Set.of("a1"), tagNames(talo));
        verify(levelChangeRepository).save(any(LevelChange.class));
    }

    @Test
    void matchingIgnoresCaseAndSurroundingWhitespace() {
        givenList(listWord(0, "talo", "noun", "house"));
        givenWords(mine(" Talo ", "noun", "house"));

        assertEquals(new CefrImportDTO(0, 1), service.importWords("u1", "A1", 1));
        assertTrue(created.isEmpty());
    }

    @Test
    void theSameOriginalWithAnotherPartOfSpeechBecomesItsNextSense() {
        Voci tree = mine("kuusi", "noun", "spruce");
        tree.setSensePosition(0);
        givenList(listWord(0, "kuusi", "num", "six"));
        givenWords(tree);

        assertEquals(new CefrImportDTO(1, 0), service.importWords("u1", "A1", 1));
        Voci six = created.getFirst();
        assertEquals("num", six.getPos());
        assertEquals(1, six.getSensePosition());
        assertEquals(List.of("spruce"), texts(tree)); // untouched
    }

    @Test
    void aWordWithoutPartOfSpeechMatchesAndGetsOne() {
        Voci talo = mine("talo", null, "house");
        givenList(listWord(0, "talo", "noun", "house"));
        givenWords(talo);

        assertEquals(new CefrImportDTO(0, 1), service.importWords("u1", "A1", 1));
        assertEquals("noun", talo.getPos());
    }

    @Test
    void aWordTheUserHasIsOnlyFilledIn() {
        Voci talo = new Voci("u1", "talo", "noun", List.of(new Translation("home")), List.of("Talo on iso."),
                LONG_AGO);
        talo.setDictionaryInfo(null, Grammar.from(new GrammarDTO(null, null, null, null, "talon!", null, null)));
        talo.setLevel(3, LONG_AGO);
        givenList(listWord(0, "talo", "noun", "/ˈtɑlo/", new GrammarDTO(1, null, null, null, "talon", "taloa",
                "taloja"), "house", "Home"));
        givenWords(talo);

        assertEquals(new CefrImportDTO(0, 1), service.importWords("u1", "A1", 1));

        assertEquals("/ˈtɑlo/", talo.getIpa());
        assertEquals(new GrammarDTO(1, null, null, null, "talon!", "taloa", "taloja"), talo.getGrammar().toDTO());
        assertEquals(List.of("home", "house"), texts(talo)); // "Home" is already there, case ignored
        assertEquals(List.of("Talo on iso."), talo.getExamples());
        assertEquals(3, talo.getLevel());
        assertEquals(LONG_AGO, talo.getLevelChangedAt());
        assertEquals(Set.of("a1"), tagNames(talo));
        verify(levelChangeRepository, never()).save(any(LevelChange.class));
    }

    @Test
    void translationsGoToTheFirstSenseUnlessAnySenseHasThem() {
        Voci first = mine("kuusi", "noun", "spruce");
        Voci second = mine("kuusi", "noun", "fir");
        second.setSensePosition(1);
        givenList(listWord(0, "kuusi", "noun", "fir", "spruce tree"));
        givenWords(second, first);

        service.importWords("u1", "A1", 1);

        assertEquals(List.of("spruce", "spruce tree"), texts(first));
        assertEquals(List.of("fir"), texts(second));
    }

    @Test
    void aWordWithTenTagsGetsNoMore() {
        Voci talo = mine("talo", "noun", "house");
        talo.setTags(IntStream.range(0, 10).mapToObj(i -> new Tag("u1", "t" + i)).toList());
        givenList(listWord(0, "talo", "noun", "house"));
        givenWords(talo);

        assertEquals(new CefrImportDTO(0, 0), service.importWords("u1", "A1", 1));
        assertEquals(10, talo.getTags().size());
    }

    @Test
    void aWordWithNothingToFillInIsNotCounted() {
        Voci talo = mine("talo", "noun", "house");
        talo.setTags(List.of(new Tag("u1", "a1")));
        givenList(listWord(0, "talo", "noun", "house"), listWord(1, "iso", "adj", "big"));
        givenWords(talo);

        assertEquals(new CefrImportDTO(1, 0), service.importWords("u1", "A1", 1));
        verify(vociRepository, never()).save(talo);
    }

    @Test
    void aLevelWithoutAListAddsNothingAndMakesNoTag() {
        when(cefrWordRepository.findByLevelOrderByPosition("C2")).thenReturn(List.of());
        givenWords();

        assertEquals(new CefrImportDTO(0, 0), service.importWords("u1", "C2", 5));
        verify(tagRepository, never()).save(any(Tag.class));
        assertTrue(created.isEmpty());
    }
}
