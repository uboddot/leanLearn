/**
 * Auth calls. The JWT lives in an HttpOnly cookie that the browser sends on
 * same-origin requests, so it never shows up here.
 * Failed requests throw an Error with the HTTP `status`.
 */

/** @typedef {{id: string, username: string, usesAiFeatures: boolean, focusMode: boolean, admin: boolean}} User */

function failure(response) {
  const error = new Error(`Request failed: ${response.status} ${response.statusText}`);
  error.status = response.status;
  return error;
}

async function send(method, path, body) {
  const response = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw failure(response);
  return response.status === 204 ? null : response.json();
}

/** @returns {Promise<User>} */
export function register(username, password, registrationCode) {
  return send("POST", "/api/auth/register", { username, password, registrationCode });
}

/** @returns {Promise<User>} */
export function login(username, password) {
  return send("POST", "/api/auth/login", { username, password });
}

/** @returns {Promise<void>} */
export async function logout() {
  await send("POST", "/api/auth/logout");
}

/**
 * Changes settings of the logged in user; those left out stay as they are.
 * @param {{usesAiFeatures?: boolean, focusMode?: boolean}} changes
 * @returns {Promise<User>} the updated user
 */
export function updateMe(changes) {
  return send("PATCH", "/api/auth/me", changes);
}

/** @returns {Promise<User | null>} the logged in user, or null if not logged in */
export async function me() {
  const response = await fetch("/api/auth/me");
  if (response.status === 401) return null;
  if (!response.ok) throw failure(response);
  return response.json();
}
