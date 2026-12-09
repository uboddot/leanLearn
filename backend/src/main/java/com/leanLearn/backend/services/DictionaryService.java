package com.leanLearn.backend.services;

import java.util.List;

import com.leanLearn.backend.model.DictionaryEntryDTO;
import com.leanLearn.backend.model.WordFormsDTO;

/** Looks up words in a dictionary. Implementations may be backed by any dictionary source. */
public interface DictionaryService {

    /**
     * Looks up a word and resolves inflected forms (e.g. Finnish "taloon") to their lemma ("talo").
     *
     * @param lang language code of the word, e.g. {@code fi}
     * @param word the word, inflected or not
     * @return one entry per lemma and part of speech; empty if the word is unknown
     */
    List<DictionaryEntryDTO> lookup(String lang, String word);

    /**
     * The declension or conjugation of a word, e.g. all cases of Finnish "talo".
     *
     * @param lang language code of the word, e.g. {@code fi}
     * @param word the dictionary form (lemma) of the word
     * @return one entry per part of speech that has an inflection table; empty if the word is unknown
     */
    List<WordFormsDTO> forms(String lang, String word);
}
