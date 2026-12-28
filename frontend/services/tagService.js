/**
 * @typedef {{name: string, words: number, phrases: number}} Tag a tag of the user, lowercase, with how many of
 *   their words and phrases have it. Tags are set with a word or phrase; one exists while an item has it
 */

/** @returns {Promise<Tag[]>} sorted by name */
export async function getTags() {
  const response = await fetch("/api/tags");
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}
