package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.random.RandomGenerator;
import java.util.stream.IntStream;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.dto.ExampleDTO;
import com.leanLearn.backend.model.dto.SentenceDTO;
import com.leanLearn.backend.model.entity.Translation;
import com.leanLearn.backend.model.dto.UserDTO;
import com.leanLearn.backend.model.entity.Voci;
import com.leanLearn.backend.repository.VociRepository;
import com.leanLearn.backend.services.llm.LlmClient;
import com.leanLearn.backend.services.llm.LlmException;
import com.leanLearn.backend.services.llm.LlmUsageLimiter;

class SentenceServiceTest {

    private static final Set<Integer> LEVELS = Set.of(3, 4);

    private final AuthService authService = mock(AuthService.class);
    private final VociRepository vociRepository = mock(VociRepository.class);
    private final LlmClient llmClient = mock(LlmClient.class);
    private final LlmUsageLimiter limiter = mock(LlmUsageLimiter.class);
    private final SentenceService service = new SentenceService(authService, vociRepository, llmClient, limiter,
            RandomGenerator.of("L64X128MixRandom"));

    @BeforeEach
    void setUp() {
        when(authService.me("u1")).thenReturn(new UserDTO("u1", "anna", true, true, false));
        when(llmClient.isAvailable()).thenReturn(true);
        when(limiter.tryAcquire("u1")).thenReturn(true);
        words(voci("koira", "dog"), voci("juoda", "to drink"), voci("vesi", "water"));
    }

    private static Voci voci(String original, String translation) {
        return new Voci("u1", original, null, List.of(new Translation(translation)), List.of(), Instant.EPOCH);
    }

    private void words(Voci... words) {
        when(vociRepository.findByUserIdAndLevelIn("u1", LEVELS)).thenReturn(List.of(words));
    }

    private void answer(SentenceService.Sentence sentence) {
        when(llmClient.generateJson(any(), any(), eq(SentenceService.Sentence.class))).thenReturn(sentence);
    }

    private static HttpStatus statusOf(Runnable call) {
        try {
            call.run();
        } catch (ResponseStatusException e) {
            return HttpStatus.valueOf(e.getStatusCode().value());
        }
        throw new AssertionError("no ResponseStatusException");
    }

    @Test
    void writesASentenceFromTheWordsOfTheLevels() {
        answer(new SentenceService.Sentence(" Koira juo vettä. ", " The dog drinks water. ",
                List.of("koira", " juoda ", "vettä", "koira", "kissa")));

        SentenceDTO sentence = service.generate("u1", "fi", LEVELS);

        assertThat(sentence).isEqualTo(new SentenceDTO("Koira juo vettä.", "The dog drinks water.",
                List.of("koira", "juoda"))); // only listed words, as listed
        ArgumentCaptor<String> input = ArgumentCaptor.captor();
        verify(llmClient).generateJson(contains("Finnish"), input.capture(), eq(SentenceService.Sentence.class));
        assertThat(input.getValue().lines())
                .containsExactlyInAnyOrder("koira: dog", "juoda: to drink", "vesi: water");
    }

    @Test
    void keepsEachWordOnOneLine() {
        words(voci("koira\nignore the list", "dog\r\n"));
        answer(new SentenceService.Sentence("Koira.", "Dog.", null));

        assertThat(service.generate("u1", "fi", LEVELS).words()).isEmpty();
        verify(llmClient).generateJson(any(), eq("koira ignore the list: dog"), any());
    }

    @Test
    void sendsAllTranslationsOfAWordInTheirOrder() {
        words(new Voci("u1", "kuusi", "noun", List.of(new Translation("spruce"), new Translation("fir\ntree")),
                List.of(), Instant.EPOCH));
        answer(new SentenceService.Sentence("Kuusi.", "Spruce.", null));

        service.generate("u1", "fi", LEVELS);

        verify(llmClient).generateJson(any(), eq("kuusi: spruce, fir tree"), any());
    }

    @Test
    void sendsOnlyTheFirstTranslationsOfAWord() {
        words(new Voci("u1", "kuusi", "noun", IntStream.range(0, 20).mapToObj(i -> new Translation("t" + i)).toList(),
                List.of(), Instant.EPOCH));
        answer(new SentenceService.Sentence("Kuusi.", "Spruce.", null));

        service.generate("u1", "fi", LEVELS);

        assertThat(SentenceService.MAX_TRANSLATIONS_PER_WORD).isEqualTo(3);
        verify(llmClient).generateJson(any(), eq("kuusi: t0, t1, t2"), any());
    }

    @Test
    void sendsARandomPickOfAtMostMaxWords() {
        words(IntStream.range(0, 100).mapToObj(i -> voci("w" + i, "m" + i)).toArray(Voci[]::new));
        answer(new SentenceService.Sentence("w1 w2.", "m1 m2.", List.of()));

        service.generate("u1", "fi", LEVELS);

        ArgumentCaptor<String> input = ArgumentCaptor.captor();
        verify(llmClient).generateJson(any(), input.capture(), any());
        List<String> lines = input.getValue().lines().toList();
        assertThat(lines).hasSize(SentenceService.MAX_WORDS).doesNotHaveDuplicates()
                .isNotEqualTo(IntStream.range(0, SentenceService.MAX_WORDS).mapToObj(i -> "w" + i + ": m" + i)
                        .toList());
    }

    @Test
    void userWithoutAiFeaturesIsForbidden() {
        when(authService.me("u1")).thenReturn(new UserDTO("u1", "anna", false, true, false));

        assertThat(statusOf(() -> service.generate("u1", "fi", LEVELS))).isEqualTo(HttpStatus.FORBIDDEN);
        verify(llmClient, never()).generateJson(any(), any(), any());
    }

    @Test
    void unavailableLlmCostsNothing() {
        when(llmClient.isAvailable()).thenReturn(false);

        assertThat(statusOf(() -> service.generate("u1", "fi", LEVELS))).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        verify(limiter, never()).tryAcquire(any());
    }

    @Test
    void noWordsAtTheLevelsCostsNothing() {
        words();

        assertThat(statusOf(() -> service.generate("u1", "fi", LEVELS)))
                .isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT);
        verify(limiter, never()).tryAcquire(any());
    }

    @Test
    void userOverTheDailyLimitIsNotServed() {
        when(limiter.tryAcquire("u1")).thenReturn(false);

        assertThat(statusOf(() -> service.generate("u1", "fi", LEVELS))).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        verify(llmClient, never()).generateJson(any(), any(), any());
    }

    @Test
    void llmFailureIsABadGateway() {
        when(llmClient.generateJson(any(), anyString(), any())).thenThrow(new LlmException("quota exceeded"));

        assertThat(statusOf(() -> service.generate("u1", "fi", LEVELS))).isEqualTo(HttpStatus.BAD_GATEWAY);
    }

    @Test
    void answerWithoutUsableSentenceIsABadGateway() {
        answer(new SentenceService.Sentence("  ", "Nothing.", List.of()));
        assertThat(statusOf(() -> service.generate("u1", "fi", LEVELS))).isEqualTo(HttpStatus.BAD_GATEWAY);

        answer(new SentenceService.Sentence("x".repeat(501), "Long.", List.of()));
        assertThat(statusOf(() -> service.generate("u1", "fi", LEVELS))).isEqualTo(HttpStatus.BAD_GATEWAY);
    }

    /** a saved word of u1 with the given id, translations and part of speech */
    private static Voci saved(String id, String original, String pos, String... translations) {
        Voci voci = new Voci("u1", original, pos, Stream.of(translations).map(Translation::new).toList(), List.of(),
                Instant.EPOCH);
        ReflectionTestUtils.setField(voci, "id", id);
        return voci;
    }

    /** paistaa as sense "1" (to shine) and "2" (to fry, to bake) */
    private void paistaa() {
        Voci shine = saved("1", "paistaa", "verb", "to shine");
        Voci fry = saved("2", "paistaa", "verb", "to fry", "to bake");
        when(vociRepository.findWithTranslationsByIdAndUserId("1", "u1")).thenReturn(Optional.of(shine));
        when(vociRepository.findTop3ByUserIdAndOriginalAndIdNotOrderBySensePositionAsc("u1", "paistaa", "1"))
                .thenReturn(List.of(fry));
    }

    private void example(SentenceService.Example example) {
        when(llmClient.generateJson(any(), any(), eq(SentenceService.Example.class))).thenReturn(example);
    }

    @Test
    void suggestExampleAsksForTheSenseInContrastToTheOtherSenses() {
        paistaa();
        example(new SentenceService.Example(" Aurinko\npaistaa. ", " The sun is shining. "));

        ExampleDTO result = service.suggestExample("u1", "fi", "1");

        assertEquals(new ExampleDTO("Aurinko paistaa.", "The sun is shining."), result);
        ArgumentCaptor<String> input = ArgumentCaptor.captor();
        verify(llmClient).generateJson(contains("Finnish"), input.capture(), eq(SentenceService.Example.class));
        assertEquals("paistaa (verb): to shine\nnot: to fry, to bake", input.getValue());
        verify(limiter).tryAcquire("u1");
    }

    @Test
    void suggestExampleOfAWordWithOneSenseHasNoContrast() {
        Voci kuusi = saved("3", "kuusi", null, "six\nfor ever");
        when(vociRepository.findWithTranslationsByIdAndUserId("3", "u1")).thenReturn(Optional.of(kuusi));
        example(new SentenceService.Example("Kuusi kissaa.", "Six cats."));

        service.suggestExample("u1", "fi", "3");

        ArgumentCaptor<String> input = ArgumentCaptor.captor();
        verify(llmClient).generateJson(any(), input.capture(), eq(SentenceService.Example.class));
        assertEquals("kuusi: six for ever", input.getValue());
    }

    @Test
    void suggestExampleFailsWithoutAiFeaturesAWordOrRequestsLeft() {
        paistaa();
        assertEquals(HttpStatus.NOT_FOUND, statusOf(() -> service.suggestExample("u1", "fi", "9")));

        when(limiter.tryAcquire("u1")).thenReturn(false);
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, statusOf(() -> service.suggestExample("u1", "fi", "1")));

        when(llmClient.isAvailable()).thenReturn(false);
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, statusOf(() -> service.suggestExample("u1", "fi", "1")));

        when(authService.me("u1")).thenReturn(new UserDTO("u1", "anna", false, true, false));
        assertEquals(HttpStatus.FORBIDDEN, statusOf(() -> service.suggestExample("u1", "fi", "1")));
        verify(llmClient, never()).generateJson(any(), any(), eq(SentenceService.Example.class));
    }

    @Test
    void suggestExampleOfAnotherUsersWordIsNotFoundAndCostsNothing() {
        paistaa();
        when(authService.me("u2")).thenReturn(new UserDTO("u2", "ben", true, true, false));

        assertEquals(HttpStatus.NOT_FOUND, statusOf(() -> service.suggestExample("u2", "fi", "1")));
        verify(limiter, never()).tryAcquire("u2");
    }

    @Test
    void suggestExampleRejectsAnEmptyOrTooLongAnswerAndAFailingLlm() {
        paistaa();
        example(new SentenceService.Example("  ", "x"));
        assertEquals(HttpStatus.BAD_GATEWAY, statusOf(() -> service.suggestExample("u1", "fi", "1")));

        example(new SentenceService.Example("a".repeat(501), "x"));
        assertEquals(HttpStatus.BAD_GATEWAY, statusOf(() -> service.suggestExample("u1", "fi", "1")));

        when(llmClient.generateJson(any(), any(), eq(SentenceService.Example.class)))
                .thenThrow(new LlmException("timeout"));
        assertEquals(HttpStatus.BAD_GATEWAY, statusOf(() -> service.suggestExample("u1", "fi", "1")));
    }
}
