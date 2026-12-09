/**
 * @typedef {{
 *   word: string,
 *   lemma: string,
 *   pos: string,
 *   forms: string[],
 *   glosses: string[],
 * }} DictionaryEntry
 */

/**
 * Looks up a word, inflected or not, e.g. ("fi", "taloon").
 * @param {string} lang
 * @param {string} word
 * @returns {Promise<DictionaryEntry[]>} empty if the word is unknown
 */
export async function lookup(lang, word) {
  const response = await fetch(
    `/api/dictionary/${encodeURIComponent(lang)}/${encodeURIComponent(word)}`,
  );
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}
