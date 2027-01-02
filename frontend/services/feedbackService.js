/**
 * Sending, reading and voting for feedback, and the admin's calls to work through it.
 * Failed requests throw an Error with the HTTP `status`.
 */

/**
 * @typedef {"BUG" | "ISSUE" | "FEATURE" | "GENERAL"} FeedbackType
 * @typedef {"OPEN" | "IN_PROGRESS" | "RESOLVED"} FeedbackStatus
 * @typedef {{
 *   id: string, type: FeedbackType, message: string, username: string | null,
 *   status: FeedbackStatus, issueNumber: number | null, issueUrl: string | null, votes: number, createdAt: string,
 * }} Feedback username is null if the user was deleted; createdAt is an ISO timestamp
 * @typedef {{
 *   id: string, type: FeedbackType, message: string, mine: boolean, status: FeedbackStatus,
 *   issueNumber: number | null, issueUrl: string | null, votes: number, voted: boolean, createdAt: string,
 * }} SharedFeedback what all users see: whether it is the user's own, but not who sent the others
 */

async function send(method, path, body) {
  const response = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const error = new Error(`Request failed: ${response.status} ${response.statusText}`);
    error.status = response.status;
    throw error;
  }
  return response;
}

const pathOf = (id) => `/api/admin/feedback/${encodeURIComponent(id)}`;

/**
 * @param {{type: FeedbackType, message: string}} feedback
 */
export async function sendFeedback(feedback) {
  await send("POST", "/api/feedback", feedback);
}

/** @returns {Promise<SharedFeedback[]>} the feedback of all users, newest first */
export async function getSharedFeedback() {
  return (await send("GET", "/api/feedback")).json();
}

const votePathOf = (id) => `/api/feedback/${encodeURIComponent(id)}/vote`;

/**
 * Gives a thumbs up.
 * @param {string} id
 * @returns {Promise<SharedFeedback>}
 */
export async function vote(id) {
  return (await send("PUT", votePathOf(id))).json();
}

/**
 * Takes the thumbs up back.
 * @param {string} id
 * @returns {Promise<SharedFeedback>}
 */
export async function unvote(id) {
  return (await send("DELETE", votePathOf(id))).json();
}

/** @returns {Promise<Feedback[]>} newest first */
export async function getFeedback() {
  return (await send("GET", "/api/admin/feedback")).json();
}

/**
 * @param {string} id
 * @param {FeedbackStatus} status
 * @returns {Promise<Feedback>}
 */
export async function setStatus(id, status) {
  return (await send("PATCH", pathOf(id), { status })).json();
}

/** @param {string} id */
export async function deleteFeedback(id) {
  await send("DELETE", pathOf(id));
}

/**
 * Links an existing GitHub issue.
 * @param {string} id
 * @param {number} number
 * @returns {Promise<Feedback>}
 */
export async function linkIssue(id, number) {
  return (await send("PUT", `${pathOf(id)}/issue`, { number })).json();
}

/**
 * Removes the link; the issue stays.
 * @param {string} id
 * @returns {Promise<Feedback>}
 */
export async function unlinkIssue(id) {
  return (await send("DELETE", `${pathOf(id)}/issue`)).json();
}

/**
 * Creates a GitHub issue in the public repository and links it.
 * @param {string} id
 * @param {{title: string, body: string}} issue
 * @returns {Promise<Feedback>}
 */
export async function createIssue(id, issue) {
  return (await send("POST", `${pathOf(id)}/issue`, issue)).json();
}
