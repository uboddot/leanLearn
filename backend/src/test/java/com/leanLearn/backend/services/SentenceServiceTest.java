package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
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
import java.util.Set;
import java.util.random.RandomGenerator;
import java.util.stream.IntStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.SentenceDTO;
import com.leanLearn.backend.model.Translation;
import com.leanLearn.backend.model.UserDTO;
import com.leanLearn.backend.model.Voci;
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
        when(authService.me("u1")).thenReturn(new UserDTO("u1", "anna", true));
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
        when(authService.me("u1")).thenReturn(new UserDTO("u1", "anna", false));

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
}
