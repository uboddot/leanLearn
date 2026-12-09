/** @returns {Promise<{id: string, original: string, translation: string}[]>} */
export async function getVocis() {
  const response = await fetch("/api/voci");
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}
