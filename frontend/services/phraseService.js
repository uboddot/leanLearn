/**
 * @typedef {{
 *   id: string,
 *   title: string | null,
 *   lines: PhraseLine[],
 *   level: number,
 *   levelChangedAt: string,
 *   createdAt: string,
 *   tags: string[],
 * }} Phrase a sentence with its translation, or a scene: a short dialogue practised as one unit. level 1
 *   (unknown) ... 4 (well practiced), levelChangedAt and createdAt are ISO timestamps: when
 *   the phrase was last answered in practice, or added, and when it was added. lines are in the order
 *   they are said, never empty; a plain phrase has one line and no title. tags are topics such as "food",
 *   lowercase and sorted, possibly none
 * @typedef {{speaker: string | null, text: string, translation: string}} PhraseLine speaker is who says the
 *   line in a scene, null in a plain phrase; either every line of a phrase has a speaker or none has
 * @typedef {{
 *   title: string | null,
 *   lines: {speaker: string | null, text: string, translation: string}[],
 *   tags?: string[],
 * }} PhraseText what is sent to save a phrase: 1 to 30 lines, speakers on all of them or on none; the tags
 *   replace the phrase's tags, missing means none
 */

async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response;
}

/** @returns {Promise<Phrase[]>} newest first */
export async function getPhrases() {
  return (await request("/api/phrases")).json();
}

/**
 * @param {PhraseText} phrase
 * @returns {Promise<Phrase>}
 */
export async function createPhrase(phrase) {
  const response = await request("/api/phrases", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(phrase),
  });
  return response.json();
}

/**
 * Replaces the title, lines and tags of a phrase; its level stays.
 * @param {string} id
 * @param {PhraseText} phrase
 * @returns {Promise<Phrase>}
 */
export async function updatePhrase(id, phrase) {
  const response = await request(`/api/phrases/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(phrase),
  });
  return response.json();
}

/** @param {string} id */
export async function deletePhrase(id) {
  await request(`/api/phrases/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * @param {string} id
 * @param {"KNOWN" | "STAY" | "RESET"} result
 * @returns {Promise<Phrase>} the phrase with its new level
 */
export async function practicePhrase(id, result) {
  const response = await request(`/api/phrases/${encodeURIComponent(id)}/practice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ result }),
  });
  return response.json();
}
