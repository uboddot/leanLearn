/**
 * @typedef {{
 *   id: string,
 *   original: string,
 *   translation: string,
 *   level: number,
 *   levelChangedAt: string,
 *   examples: string[],
 * }} Voci level 1 (unknown) ... 4 (well practiced), levelChangedAt is an ISO timestamp,
 *   examples are sentences using the word, possibly none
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
 * @param {{original: string, translation: string, examples?: string[]}} voci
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
 * Changes the text and example sentences of a word; its level stays.
 * @param {string} id
 * @param {{original: string, translation: string, examples: string[]}} voci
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
