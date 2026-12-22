/**
 * @typedef {{
 *   id: string,
 *   original: string,
 *   pos: string | null,
 *   ipa: string | null,
 *   grammar: Grammar | null,
 *   translations: Translation[],
 *   sensePosition: number,
 *   level: number,
 *   levelChangedAt: string,
 *   examples: string[],
 *   createdAt: string,
 *   tags: string[],
 * }} Voci level 1 (unknown) ... 4 (well practiced), levelChangedAt and createdAt are ISO timestamps:
 *   when the word was last answered in practice, or added, and when it was added;
 *   examples are sentences using the word, possibly none. pos is the part of speech, e.g. "noun", or null;
 *   translations are in the user's order, the first is the main one, never empty. ipa and grammar come
 *   from the dictionary. Words with the same original are the senses of one word, ordered by sensePosition.
 *   tags are topics such as "food", lowercase and sorted, possibly none
 * @typedef {{text: string, note: string | null, labels: string[]}} Translation labels are dictionary usage
 *   labels such as "informal"; note is a short qualifier such as "building"
 * @typedef {{
 *   kotusType: number | null, verbGroup: number | null, stem: string | null, pastParticiple: string | null,
 *   genitive: string | null, partitive: string | null, pluralPartitive: string | null,
 * }} Grammar Finnish grammar of a word: verbs have verbGroup, stem and pastParticiple, nominals the cases
 * @typedef {{
 *   original: string, pos: string | null, ipa?: string | null, grammar?: Grammar | null,
 *   translations: {text: string, note?: string | null, labels?: string[]}[], examples?: string[],
 *   tags?: string[],
 * }} VociText what is sent to save a word; the tags replace the word's tags, missing means none
 */

async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response;
}

/** @returns {Promise<Voci[]>} */
export async function getVocis() {
  return (await request("/api/voci")).json();
}

/**
 * Every level the user's words got, oldest first: level 1 when added, then each change from practicing.
 * @returns {Promise<{vociId: string, level: number, changedAt: string}[]>} changedAt is an ISO timestamp
 */
export async function getLevelChanges() {
  return (await request("/api/voci/level-changes")).json();
}

/**
 * @param {VociText} voci
 * @returns {Promise<Voci>}
 */
export async function createVoci(voci) {
  const response = await request("/api/voci", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(voci),
  });
  return response.json();
}

/**
 * Replaces the text, part of speech, translations, example sentences and tags of a word; its level stays.
 * Sending the translations in a new order reorders them.
 * @param {string} id
 * @param {VociText} voci
 * @returns {Promise<Voci>}
 */
export async function updateVoci(id, voci) {
  const response = await request(`/api/voci/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(voci),
  });
  return response.json();
}

/** @param {string} id */
export async function deleteVoci(id) {
  await request(`/api/voci/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * @param {string} id
 * @param {"KNOWN" | "STAY" | "RESET"} result
 * @returns {Promise<Voci>} the word with its new level
 */
export async function practiceVoci(id, result) {
  const response = await request(`/api/voci/${encodeURIComponent(id)}/practice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ result }),
  });
  return response.json();
}

/**
 * Moves the translations at the given positions to a new sense of the word.
 * @param {string} id
 * @param {number[]} positions from 0 for the main translation; at least one has to stay
 * @returns {Promise<{source: Voci, created: Voci}>} the word with the translations that stayed, and the new sense
 */
export async function splitVoci(id, positions) {
  const response = await request(`/api/voci/${encodeURIComponent(id)}/split`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ positions }),
  });
  return response.json();
}

/**
 * Appends what the word lacks of another sense of it and deletes that sense; the word keeps its level.
 * @param {string} id the sense that stays
 * @param {string} otherId the sense that goes
 * @returns {Promise<Voci>} the merged word
 */
export async function mergeVoci(id, otherId) {
  const response = await request(`/api/voci/${encodeURIComponent(id)}/merge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ otherId }),
  });
  return response.json();
}

/**
 * Appends an example sentence to a word; one it has already is not added twice.
 * @param {string} id
 * @param {string} sentence
 * @returns {Promise<Voci>} the word with its examples
 */
export async function addExample(id, sentence) {
  const response = await request(`/api/voci/${encodeURIComponent(id)}/examples`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sentence }),
  });
  return response.json();
}
