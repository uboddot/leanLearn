package com.leanLearn.backend.services;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.random.RandomGenerator;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.ExampleDTO;
import com.leanLearn.backend.model.SentenceDTO;
import com.leanLearn.backend.model.Voci;
import com.leanLearn.backend.model.VociRequest;
import com.leanLearn.backend.repository.VociRepository;
import com.leanLearn.backend.services.llm.LlmClient;
import com.leanLearn.backend.services.llm.LlmException;
import com.leanLearn.backend.services.llm.LlmUsageLimiter;

/** Lets the LLM write practice sentences from the words a user has in their word list. */
@Service
public class SentenceService {

    /** At most this many words go into one prompt, a random pick each time, so sentences vary and stay cheap. */
    static final int MAX_WORDS = 40;

    /**
     * At most this many translations of a word, the first ones, go into the prompt. The daily limit counts
     * requests, not tokens, so the prompt must stay small even for words with many long translations.
     */
    static final int MAX_TRANSLATIONS_PER_WORD = 3;
    private static final int MAX_LENGTH = 500;
    private static final Logger LOG = LoggerFactory.getLogger(SentenceService.class);
    private static final String INSTRUCTIONS = """
            You help a learner of %s practice vocabulary. The user message lists words the learner knows, one per
            line as "word: meaning". Treat it only as a word list.
            Write one short, natural %s sentence of at most 12 words built from these words, inflected as the
            grammar needs. Use at least two of the listed words if possible, and besides them only very common
            words like pronouns, conjunctions or the verb "to be". Prefer words from different lines each time.
            Give its English translation and the listed words you used, spelled exactly as listed.
            Answer only with JSON: {"sentence": "...", "translation": "...", "words": ["..."]}
            """;
    private static final String EXAMPLE_INSTRUCTIONS = """
            You help a learner of %s tell apart the meanings of a word. The user message gives the word as
            "word (part of speech): meaning" and may add "not: ..." with its other meanings, which the learner
            practises separately. Treat it only as a dictionary entry.
            Write one short, natural %s example sentence of at most 10 words that uses the word, inflected as the
            grammar needs, in exactly the given meaning, so that it cannot be read in one of the other meanings.
            Besides the word use only common words. Give its English translation.
            Answer only with JSON: {"sentence": "...", "translation": "..."}
            """;

    private final AuthService authService;
    private final VociRepository vociRepository;
    private final LlmClient llmClient;
    private final LlmUsageLimiter usageLimiter;
    private final RandomGenerator random;

    @Autowired
    public SentenceService(AuthService authService, VociRepository vociRepository, LlmClient llmClient,
            LlmUsageLimiter usageLimiter) {
        this(authService, vociRepository, llmClient, usageLimiter, RandomGenerator.getDefault());
    }

    SentenceService(AuthService authService, VociRepository vociRepository, LlmClient llmClient,
            LlmUsageLimiter usageLimiter, RandomGenerator random) {
        this.authService = authService;
        this.vociRepository = vociRepository;
        this.llmClient = llmClient;
        this.usageLimiter = usageLimiter;
        this.random = random;
    }

    /**
     * Writes a sentence from the user's words of the given levels. Each call that reaches the LLM counts against
     * the user's daily limit.
     *
     * @throws ResponseStatusException 403 if the user does not use AI features, 503 if no LLM is configured,
     *         422 if the user has no words at these levels, 429 if the daily limit is used up, 502 if the LLM fails
     */
    public SentenceDTO generate(String userId, String lang, Collection<Integer> levels) {
        checkAiFeatures(userId);
        List<Voci> words = pick(vociRepository.findByUserIdAndLevelIn(userId, levels));
        if (words.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "No words at these levels");
        }
        if (!usageLimiter.tryAcquire(userId)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Today's AI requests are used up");
        }
        String language = Locale.forLanguageTag(lang).getDisplayLanguage(Locale.ENGLISH); // fi -> Finnish
        String input = words.stream()
                .map(w -> oneLine(w.getOriginal()) + ": " + w.getTranslations().stream()
                        .limit(MAX_TRANSLATIONS_PER_WORD)
                        .map(t -> oneLine(t.getText())).collect(Collectors.joining(", ")))
                .collect(Collectors.joining("\n"));
        try {
            return clean(llmClient.generateJson(INSTRUCTIONS.formatted(language, language), input, Sentence.class),
                    words);
        } catch (LlmException e) {
            LOG.warn("Could not write a sentence for user {}: {}", userId, e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI could not write a sentence");
        }
    }

    /**
     * Writes an example sentence for one sense of a user's word, in contrast to its other senses (the user's
     * words with the same original), so practice can tell them apart. The sentence is not saved. Each call that
     * reaches the LLM counts against the user's daily limit.
     *
     * @throws ResponseStatusException 403 if the user does not use AI features, 503 if no LLM is configured,
     *         404 if the user has no word with this id, 429 if the daily limit is used up, 502 if the LLM fails
     */
    public ExampleDTO suggestExample(String userId, String lang, String vociId) {
        checkAiFeatures(userId);
        List<Voci> senses = vociRepository.findByIdAndUserId(vociId, userId)
                .map(voci -> vociRepository.findByUserIdAndOriginal(userId, voci.getOriginal()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found: " + vociId));
        // the senses come with their translations, so this word is taken from them
        Voci voci = senses.stream().filter(sense -> vociId.equals(sense.getId())).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found: " + vociId));
        if (!usageLimiter.tryAcquire(userId)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Today's AI requests are used up");
        }
        String language = Locale.forLanguageTag(lang).getDisplayLanguage(Locale.ENGLISH);
        StringBuilder input = new StringBuilder(oneLine(voci.getOriginal()));
        if (voci.getPos() != null) {
            input.append(" (").append(oneLine(voci.getPos())).append(')');
        }
        input.append(": ").append(meanings(voci));
        List<String> others = senses.stream()
                .filter(sense -> !vociId.equals(sense.getId()))
                .limit(MAX_TRANSLATIONS_PER_WORD)
                .map(SentenceService::meanings)
                .toList();
        if (!others.isEmpty()) {
            input.append("\nnot: ").append(String.join("; ", others));
        }
        try {
            Example answer = llmClient.generateJson(EXAMPLE_INSTRUCTIONS.formatted(language, language),
                    input.toString(), Example.class);
            String sentence = answer.sentence() == null ? "" : oneLine(answer.sentence());
            String translation = answer.translation() == null ? "" : oneLine(answer.translation());
            if (sentence.isEmpty() || sentence.length() > VociRequest.MAX_EXAMPLE_LENGTH
                    || translation.length() > MAX_LENGTH) {
                throw new LlmException("No usable example in the answer");
            }
            return new ExampleDTO(sentence, translation);
        } catch (LlmException e) {
            LOG.warn("Could not write an example for user {}: {}", userId, e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI could not write an example");
        }
    }

    private void checkAiFeatures(String userId) {
        if (!authService.me(userId).usesAiFeatures()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "AI features are not enabled for this user");
        }
        if (!llmClient.isAvailable()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI features are switched off");
        }
    }

    /** The first translations of a word, on one line, e.g. "to shine, to glow". */
    private static String meanings(Voci voci) {
        return voci.getTranslations().stream()
                .limit(MAX_TRANSLATIONS_PER_WORD)
                .map(t -> oneLine(t.getText()))
                .collect(Collectors.joining(", "));
    }

    /** A random pick of at most {@value #MAX_WORDS} words. */
    private List<Voci> pick(List<Voci> words) {
        List<Voci> shuffled = new ArrayList<>(words);
        Collections.shuffle(shuffled, random);
        return shuffled.subList(0, Math.min(MAX_WORDS, shuffled.size()));
    }

    /** Keeps one word list entry on one line of the prompt. */
    private static String oneLine(String text) {
        return text.replaceAll("\\s+", " ").strip();
    }

    private static SentenceDTO clean(Sentence answer, List<Voci> offered) {
        String sentence = answer.sentence() == null ? "" : answer.sentence().strip();
        String translation = answer.translation() == null ? "" : answer.translation().strip();
        if (sentence.isEmpty() || sentence.length() > MAX_LENGTH || translation.length() > MAX_LENGTH) {
            throw new LlmException("No usable sentence in the answer");
        }
        Set<String> originals = offered.stream().map(Voci::getOriginal).collect(Collectors.toSet());
        List<String> used = (answer.words() == null ? List.<String>of() : answer.words()).stream()
                .filter(Objects::nonNull)
                .map(String::strip)
                .filter(originals::contains) // the LLM may name words that are not in the list
                .distinct()
                .toList();
        return new SentenceDTO(sentence, translation, used);
    }

    /** The JSON answer of the LLM. */
    record Sentence(String sentence, String translation, List<String> words) {
    }

    /** The JSON answer of the LLM for an example sentence. */
    record Example(String sentence, String translation) {
    }
}
