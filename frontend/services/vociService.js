/** @typedef {{id: string, original: string, translation: string}} Voci */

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
 * @param {{original: string, translation: string}} voci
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

/** @param {string} id */
export async function deleteVoci(id) {
  await request(`/api/voci/${encodeURIComponent(id)}`, { method: "DELETE" });
}
