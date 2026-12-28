/**
 * @typedef {{sentence: string, translation: string, words: string[]}} Sentence
 * `words` are the user's words the sentence uses, as they are in the word list
 */

/**
 * Lets the LLM write a practice sentence from the user's words at the given levels.
 * Failed requests throw an Error with the HTTP `status`.
 * @param {string} lang
 * @param {number[]} levels
 * @returns {Promise<Sentence>}
 */
export async function generateSentence(lang, levels) {
  const response = await fetch("/api/sentences", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang, levels }),
  });
  if (!response.ok) {
    const error = new Error(`Request failed: ${response.status} ${response.statusText}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/**
 * Lets the LLM suggest an example sentence for one sense of a saved word, in contrast to its other senses.
 * Nothing is saved. Failed requests throw an Error with the HTTP `status`.
 * @param {string} lang
 * @param {string} vociId
 * @returns {Promise<{sentence: string, translation: string}>}
 */
export async function suggestExample(lang, vociId) {
  const response = await fetch("/api/sentences/example", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang, vociId }),
  });
  if (!response.ok) {
    const error = new Error(`Request failed: ${response.status} ${response.statusText}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}
