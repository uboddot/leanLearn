/**
 * @typedef {{level: string, count: number}} CefrLevel a CEFR level that has a word list, e.g. A1
 * @typedef {{
 *   id: string,
 *   original: string,
 *   pos: string | null,
 *   translations: {text: string, note: string | null, labels: string[]}[],
 * }} CefrWord a Finnish word of a list; translations are English, the main one first, never empty
 */

async function request(url) {
  const response = await fetch(url);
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
