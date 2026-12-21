package com.leanLearn.backend.services;

import java.util.List;

import com.leanLearn.backend.model.dto.DictionaryEntryDTO;
import com.leanLearn.backend.model.dto.TranslationGroupDTO;
import com.leanLearn.backend.model.dto.WordFormsDTO;
import org.jspecify.annotations.Nullable;

/** Looks up words in a dictionary. Implementations may be backed by any dictionary source. */
public interface DictionaryService {

    /**
     * Looks up a word and resolves inflected forms (e.g. Finnish "taloon") to their lemma ("talo").
     *
     * @param lang language code of the word, e.g. {@code fi}
     * @param word the word, inflected or not
     * @param guessingUserId if not {@code null}, an LLM may guess the lemma when the dictionary has no entry for the
     *        word (e.g. inflected forms without their own entry), counted against this user's daily LLM limit;
     *        guesses are checked against the lemma's forms. {@code null} looks up the dictionary only
     * @return one entry per lemma and part of speech; empty if the word is unknown
     */
    List<DictionaryEntryDTO> lookup(String lang, String word, @Nullable String guessingUserId);

    /**
     * The declension or conjugation of a word, e.g. all cases of Finnish "talo".
     *
     * @param lang language code of the word, e.g. {@code fi}
     * @param word the dictionary form (lemma) of the word
     * @return one entry per part of speech that has an inflection table; empty if the word is unknown
     */
    List<WordFormsDTO> forms(String lang, String word);

    /**
     * The translations of a word into another language, e.g. English "house" into Finnish "talo".
     *
     * @param source language code of the word, e.g. {@code en}
     * @param target language code of the translations, e.g. {@code fi}
     * @param word the dictionary form of the word
     * @return one group per part of speech and sense, in dictionary order; empty if the word or its translations
     *         are unknown
     */
    List<TranslationGroupDTO> translations(String source, String target, String word);
}
