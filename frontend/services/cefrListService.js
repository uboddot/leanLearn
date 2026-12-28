/**
 * @typedef {{level: string, count: number}} CefrLevel a CEFR level that has a word list, e.g. A1
 * @typedef {{
 *   id: string,
 *   original: string,
 *   pos: string | null,
 *   ipa: string | null,
 *   grammar: import("../models/dictionary.js").Grammar | null,
 *   translations: {text: string, note: string | null, labels: string[]}[],
 * }} CefrWord a Finnish word of a list with its pronunciation and grammar, both null if unknown; translations are
 *   English, the main one first, never empty
 * @typedef {{added: number, updated: number}} CefrImport what an import did: the new words added, and the words
 *   the user already had that were filled in
 */

async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response;
}

/** @returns {Promise<CefrLevel[]>} A1 first */
export async function getLevels() {
  return (await request("/api/cefr-lists")).json();
}

/**
 * @param {string} level
 * @returns {Promise<CefrWord[]>} in the list's order
 */
export async function getWords(level) {
  return (await request(`/api/cefr-lists/${encodeURIComponent(level)}`)).json();
}

/**
 * Adds the next words of a level's list the user does not have yet to their words.
 * @param {string} level
 * @param {number} count how many new words, 1 to 200
 * @returns {Promise<CefrImport>}
 */
export async function importWords(level, count) {
  const response = await request(`/api/cefr-lists/${encodeURIComponent(level)}/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ count }),
  });
  return response.json();
}
