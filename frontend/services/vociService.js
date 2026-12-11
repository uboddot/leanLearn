/**
 * @typedef {{
 *   id: string,
 *   original: string,
 *   pos: string | null,
 *   translations: {text: string}[],
 *   level: number,
 *   levelChangedAt: string,
 *   examples: string[],
 *   createdAt: string,
 * }} Voci level 1 (unknown) ... 4 (well practiced), levelChangedAt and createdAt are ISO timestamps,
 *   examples are sentences using the word, possibly none. pos is the part of speech, e.g. "noun", or null;
 *   translations are in the user's order, the first is the main one, never empty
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
 * @param {{original: string, pos?: string | null, translations: {text: string}[], examples?: string[]}} voci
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
 * Replaces the text, part of speech, translations and example sentences of a word; its level stays.
 * Sending the translations in a new order reorders them.
 * @param {string} id
 * @param {{original: string, pos: string | null, translations: {text: string}[], examples: string[]}} voci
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
