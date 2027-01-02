import { State } from "../laf/index.js";
import { FEEDBACK_TYPES } from "./FeedbackModel.js";

/** as much as the backend accepts */
export const MAX_ISSUE_TITLE_LENGTH = 256;
export const MAX_ISSUE_BODY_LENGTH = 10000;

/** a longer first line of the message is cut for the suggested issue title */
const SUGGESTED_TITLE_LENGTH = 80;

export const STATUSES = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
];

const ALL = "ALL";
export const FILTERS = [...STATUSES, { value: ALL, label: "All" }];

const MESSAGES = {
  401: "Your login has expired. Log in again.",
  403: "Only the admin may do this. Log in again.",
  404: "This feedback has been deleted. Reload the page.",
  409: "An issue is linked already. Reload the page to see it.",
  502: "GitHub did not create the issue. Check that the token is valid and may write issues.",
  503: "No GitHub token is configured on the server (APP_GITHUB_TOKEN). You can still link an existing issue.",
};
const messageOf = (e) => MESSAGES[e.status] ?? e.message;

/** "42" or "#42" -> 42, anything else -> null */
function issueNumberOf(text) {
  const match = /^#?([1-9]\d{0,8})$/.exec(text.trim());
  return match ? Number(match[1]) : null;
}

/** the first line of the message, cut at a word */
function suggestedTitle(message) {
  const line = message.trim().split("\n")[0].trim();
  if (line.length <= SUGGESTED_TITLE_LENGTH) return line;
  return `${line.slice(0, SUGGESTED_TITLE_LENGTH).replace(/\s+\S*$/, "")}…`;
}

/**
 * @typedef {import("../services/feedbackService.js").Feedback} Feedback
 */

/**
 * Presentation model of the admin's page: all feedback, filtered by status, with its status and GitHub issue.
 * @param {{
 *   getFeedback: () => Promise<Feedback[]>,
 *   setStatus: (id: string, status: string) => Promise<Feedback>,
 *   deleteFeedback: (id: string) => Promise<void>,
 *   linkIssue: (id: string, number: number) => Promise<Feedback>,
 *   unlinkIssue: (id: string) => Promise<Feedback>,
 *   createIssue: (id: string, issue: {title: string, body: string}) => Promise<Feedback>,
 * }} service
 */
export function createFeedbackInboxModel(service) {
  const items = new State([]);
  const loaded = new State(false);
  const filter = new State("OPEN");
  const error = new State(null);
  const busy = new State(false); // one change at a time
  const confirming = new State(null); // id of the feedback whose Delete waits for a second click
  const linking = new State(null); // id of the feedback with the input for an issue number
  const linkNumber = new State("");

  // the dialog to create an issue
  const drafting = new State(null); // the feedback, or null while the dialog is closed
  const title = new State("");
  const body = new State("");
  const draftError = new State(null);

  let session = 0; // an answer from before a logout is ignored

  const shown = () => {
    const status = filter.subscribe();
    return items.subscribe().filter((f) => status === ALL || f.status === status);
  };
  const countOf = (status) => items.subscribe().filter((f) => status === ALL || f.status === status).length;
  const isFilter = (status) => filter.subscribe() === status;
  const emptyMessage = () => {
    if (!loaded.subscribe() || shown().length > 0) return null;
    return items.subscribe().length === 0 ? "No feedback yet." : "No feedback with this status.";
  };

  const typeLabel = (feedback) => FEEDBACK_TYPES.find((t) => t.value === feedback.type)?.label ?? feedback.type;
  const votesLabel = ({ votes }) => (votes === 1 ? "1 vote" : `${votes} votes`);
  /** who sent it */
  const senderLabel = (feedback) => feedback.username ?? "Deleted user";

  /**
   * Runs a change and hands its result to `onDone`, unless the admin logged out meanwhile.
   * @param {State} target where a failure is shown
   */
  async function run(target, change, onDone) {
    if (busy.peek()) return;
    const current = session;
    busy.update(true);
    target.update(null);
    try {
      const result = await change();
      if (current === session) onDone(result);
    } catch (e) {
      if (current === session) target.update(messageOf(e));
    } finally {
      if (current === session) busy.update(false);
    }
  }

  const replace = (updated) => items.update(items.peek().map((f) => (f.id === updated.id ? updated : f)));

  const load = () =>
    run(error, service.getFeedback, (all) => {
      items.update(all);
      loaded.update(true);
    });

  const setFilter = (status) => {
    confirming.update(null);
    stopLinking();
    filter.update(status);
  };

  const setStatus = (feedback, status) => run(error, () => service.setStatus(feedback.id, status), replace);

  const askDelete = (feedback) => confirming.update(feedback.id);
  const cancelDelete = () => confirming.update(null);
  const isConfirming = (feedback) => confirming.subscribe() === feedback.id;
  /** Deletes the feedback that askDelete was called for. */
  function remove(feedback) {
    if (confirming.peek() !== feedback.id) return undefined;
    return run(error, () => service.deleteFeedback(feedback.id), () => {
      confirming.update(null);
      items.update(items.peek().filter((f) => f.id !== feedback.id));
    });
  }

  const isLinking = (feedback) => linking.subscribe() === feedback.id;
  function startLinking(feedback) {
    linkNumber.update("");
    linking.update(feedback.id);
  }
  function stopLinking() {
    linking.update(null);
  }
  const canLink = () => !busy.subscribe() && issueNumberOf(linkNumber.subscribe()) !== null;
  function link(feedback) {
    if (!canLink()) return undefined;
    const number = issueNumberOf(linkNumber.peek());
    return run(error, () => service.linkIssue(feedback.id, number), (updated) => {
      stopLinking();
      replace(updated);
    });
  }
  const unlink = (feedback) => run(error, () => service.unlinkIssue(feedback.id), replace);

  /** Opens the dialog with the message as text. Who sent it is left out: the issue is public. */
  function openDraft(feedback) {
    title.update(suggestedTitle(feedback.message));
    body.update(feedback.message);
    draftError.update(null);
    drafting.update(feedback);
  }
  const closeDraft = () => drafting.update(null);
  const canCreate = () => !busy.subscribe() && title.subscribe().trim() !== "";
  function create() {
    const feedback = drafting.peek();
    if (!feedback || !canCreate()) return undefined;
    const issue = { title: title.peek().trim(), body: body.peek().trim() };
    return run(draftError, () => service.createIssue(feedback.id, issue), (updated) => {
      closeDraft();
      stopLinking();
      replace(updated);
    });
  }

  /** Call on logout. */
  function clear() {
    session++;
    items.update([]);
    loaded.update(false);
    filter.update("OPEN");
    error.update(null);
    busy.update(false);
    confirming.update(null);
    stopLinking();
    closeDraft();
  }

  return {
    items,
    filter,
    error,
    busy,
    shown,
    countOf,
    isFilter,
    emptyMessage,
    typeLabel,
    senderLabel,
    votesLabel,
    load,
    setFilter,
    setStatus,
    askDelete,
    cancelDelete,
    isConfirming,
    remove,
    linkNumber,
    isLinking,
    startLinking,
    stopLinking,
    canLink,
    link,
    unlink,
    /** the dialog to create an issue */
    draft: { editing: drafting, title, body, error: draftError, open: openDraft, close: closeDraft, canCreate, create },
    clear,
  };
}
