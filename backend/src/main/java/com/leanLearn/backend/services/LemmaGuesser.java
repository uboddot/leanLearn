package com.leanLearn.backend.services;

import java.util.List;
import java.util.Locale;
import java.util.Objects;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.leanLearn.backend.services.llm.LlmClient;
import com.leanLearn.backend.services.llm.LlmException;
import com.leanLearn.backend.services.llm.LlmUsageLimiter;

/**
 * Asks the LLM which dictionary forms (lemmas) a word could be an inflection of, e.g. Finnish "hassulta" gives
 * "hassu". The answers are only guesses: callers have to check them against the dictionary.
 */
@Service
public class LemmaGuesser {

    static final int MAX_GUESSES = 3;
    private static final int MAX_LENGTH = 100;
    private static final Logger LOG = LoggerFactory.getLogger(LemmaGuesser.class);
    private static final String INSTRUCTIONS = """
            You are a morphological analyzer for %s. The user message is a single %s word, possibly inflected.
            Name the dictionary forms (lemmas) it can be an inflected form of, most likely first, at most %d.
            Use the form Wiktionary uses as the entry title, e.g. the nominative singular of nouns and adjectives
            and the infinitive of verbs, with the capitalization of the entry title.
            Answer only with JSON: {"lemmas": ["..."]}. If it is not a word of %s, answer {"lemmas": []}.
            """;

    private final LlmClient llmClient;
    private final LlmUsageLimiter usageLimiter;

    public LemmaGuesser(LlmClient llmClient, LlmUsageLimiter usageLimiter) {
        this.llmClient = llmClient;
        this.usageLimiter = usageLimiter;
    }

    /**
     * Guesses the lemmas of a word. Each call that reaches the LLM counts against the user's daily limit.
     *
     * @param userId the user the guess is made for
     * @param lang language code of the word, e.g. {@code fi}
     * @param word the word, usually inflected
     * @return up to {@value #MAX_GUESSES} distinct guesses, most likely first; empty if the LLM is unavailable,
     *         the user's daily limit is used up, or the LLM fails or does not know the word
     */
    public List<String> guess(String userId, String lang, String word) {
        if (!llmClient.isAvailable()) {
            return List.of();
        }
        if (!usageLimiter.tryAcquire(userId)) {
            LOG.info("User {} has used up today's LLM requests", userId);
            return List.of();
        }
        String language = Locale.forLanguageTag(lang).getDisplayLanguage(Locale.ENGLISH); // fi -> Finnish
        String instructions = INSTRUCTIONS.formatted(language, language, MAX_GUESSES, language);
        try {
            List<String> lemmas = llmClient.generateJson(instructions, word, Lemmas.class).lemmas();
            return (lemmas == null ? List.<String>of() : lemmas).stream()
                    .filter(Objects::nonNull)
                    .map(String::strip)
                    // the word itself was already looked up; other spellings (e.g. "Helsinki" for "helsinki") stay
                    .filter(lemma -> !lemma.isEmpty() && lemma.length() <= MAX_LENGTH && !lemma.equals(word))
                    .distinct()
                    .limit(MAX_GUESSES)
                    .toList();
        } catch (LlmException e) {
            LOG.warn("Could not guess the lemma of '{}' ({}): {}", word, lang, e.getMessage());
            return List.of();
        }
    }

    /** The JSON answer of the LLM. */
    record Lemmas(List<String> lemmas) {
    }
}
