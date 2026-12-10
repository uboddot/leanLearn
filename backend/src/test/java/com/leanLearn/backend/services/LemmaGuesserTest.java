package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.leanLearn.backend.services.llm.DisabledLlmClient;
import com.leanLearn.backend.services.llm.LlmClient;
import com.leanLearn.backend.services.llm.LlmException;
import com.leanLearn.backend.services.llm.LlmUsageLimiter;

class LemmaGuesserTest {

    private final LlmClient llmClient = mock(LlmClient.class);
    private final LlmUsageLimiter limiter = mock(LlmUsageLimiter.class);
    private final LemmaGuesser guesser = new LemmaGuesser(llmClient, limiter);

    @BeforeEach
    void setUp() {
        when(llmClient.isAvailable()).thenReturn(true);
        when(limiter.tryAcquire("u1")).thenReturn(true);
    }

    private void answer(String... lemmas) {
        when(llmClient.generateJson(any(), eq("hassulta"), eq(LemmaGuesser.Lemmas.class)))
                .thenReturn(new LemmaGuesser.Lemmas(lemmas == null ? null : Arrays.asList(lemmas)));
    }

    @Test
    void asksForTheLemmasOfTheWordInItsLanguage() {
        answer("hassu");

        assertThat(guesser.guess("u1", "fi", "hassulta")).containsExactly("hassu");
        verify(llmClient).generateJson(contains("Finnish"), eq("hassulta"), eq(LemmaGuesser.Lemmas.class));
    }

    @Test
    void cleansUpTheAnswer() {
        answer(" hassu ", "", null, "hassu", "hassulta", "Hassu", "x".repeat(101), "hauska", "hupsu");

        assertThat(guesser.guess("u1", "fi", "hassulta")).containsExactly("hassu", "Hassu", "hauska");
    }

    @Test
    void missingListGivesNoGuesses() {
        answer((String[]) null);

        assertThat(guesser.guess("u1", "fi", "hassulta")).isEmpty();
    }

    @Test
    void llmFailureGivesNoGuesses() {
        when(llmClient.generateJson(any(), any(), any())).thenThrow(new LlmException("quota exceeded"));

        assertThat(guesser.guess("u1", "fi", "hassulta")).isEmpty();
    }

    @Test
    void unavailableLlmIsNotAsked() {
        LlmClient disabled = mock(DisabledLlmClient.class);
        when(disabled.isAvailable()).thenReturn(false);

        assertThat(new LemmaGuesser(disabled, limiter).guess("u1", "fi", "hassulta")).isEqualTo(List.of());
        verify(disabled, never()).generateJson(any(), any(), any());
        verify(limiter, never()).tryAcquire(any()); // costs the user nothing
    }

    @Test
    void userOverTheDailyLimitIsNotAsked() {
        when(limiter.tryAcquire("u2")).thenReturn(false);

        assertThat(guesser.guess("u2", "fi", "hassulta")).isEmpty();
        verify(llmClient, never()).generateJson(any(), any(), any());
    }
}
