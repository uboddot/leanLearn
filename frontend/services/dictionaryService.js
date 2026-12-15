/**
 * @typedef {{
 *   word: string,
 *   lemma: string,
 *   pos: string,
 *   forms: string[],
 *   ipa: string | null,
 *   glosses: {text: string, note: string | null, labels: string[]}[],
 *   grammar: import("./vociService.js").Grammar | null,
 * }} DictionaryEntry forms says which forms of the lemma the word is; each gloss is one meaning, split into a
 *   short translation, a note and usage labels; ipa and grammar belong to the lemma and are null if unknown
 */

/**
 * @typedef {{form: string, tags: string[]}} WordForm
 * @typedef {{word: string, pos: string, forms: WordForm[]}} WordForms
 */

/**
 * @typedef {{pos: string, sense: string | null, words: string[]}} TranslationGroup one sense of a word with its
 *   translations; sense is in the word's language and null if unknown
 */

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

/**
 * Looks up a word, inflected or not, e.g. ("fi", "taloon").
 * @param {string} lang
 * @param {string} word
 * @returns {Promise<DictionaryEntry[]>} empty if the word is unknown
 */
export function lookup(lang, word) {
  return get(`/api/dictionary/${encodeURIComponent(lang)}/${encodeURIComponent(word)}`);
}

/**
 * The declension or conjugation of a dictionary form, e.g. ("fi", "talo").
 * @param {string} lang
 * @param {string} word
 * @returns {Promise<WordForms[]>} one entry per part of speech; empty if there is no table
 */
export function forms(lang, word) {
  return get(`/api/dictionary/${encodeURIComponent(lang)}/${encodeURIComponent(word)}/forms`);
}

/**
 * The translations of a word into another language, e.g. ("en", "fi", "house") gives talo.
 * @param {string} source language of the word
 * @param {string} target language of the translations
 * @param {string} word
 * @returns {Promise<TranslationGroup[]>} one group per part of speech and sense; empty if none are known
 */
export function translations(source, target, word) {
  return get(
    `/api/dictionary/${encodeURIComponent(source)}/${encodeURIComponent(word)}/translations/${encodeURIComponent(target)}`,
  );
}
