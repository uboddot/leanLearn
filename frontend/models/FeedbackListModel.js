import { State } from "../laf/index.js";
import { STATUSES } from "./FeedbackInboxModel.js";
import { FEEDBACK_TYPES } from "./FeedbackModel.js";

const MESSAGES = {
  401: "Your login has expired. Log in again.",
  404: "This feedback has been deleted. Reload the page.",
};
const messageOf = (e) => MESSAGES[e.status] ?? e.message;

/** @typedef {import("../services/feedbackService.js").SharedFeedback} SharedFeedback */

/**
 * Presentation model of the feedback page: what all users have sent, newest first, with a thumbs up to vote.
 * @param {{
 *   getSharedFeedback: () => Promise<SharedFeedback[]>,
 *   vote: (id: string) => Promise<SharedFeedback>,
 *   unvote: (id: string) => Promise<SharedFeedback>,
 * }} service
 */
export function createFeedbackListModel(service) {
  const items = new State([]);
  // apart from the items, so that a vote does not re-render the list and drop the keyboard focus
  const votes = new State({}); // id -> {count, voted}
  const loaded = new State(false);
  const onlyMine = new State(false);
  const error = new State(null);
  const voting = new Set(); // ids with a vote on its way
  let session = 0; // an answer from before a logout is ignored
  let latestLoad = 0; // only the newest load is shown

  const shown = () => {
    const mine = onlyMine.subscribe();
    return items.subscribe().filter((f) => !mine || f.mine);
  };
  const count = () => items.subscribe().length;
  const mineCount = () => items.subscribe().filter((f) => f.mine).length;
  const emptyMessage = () => {
    if (!loaded.subscribe() || shown().length > 0) return null;
    return onlyMine.subscribe() ? "You have not sent any feedback yet." : "No feedback yet.";
  };

  const typeLabel = (feedback) => FEEDBACK_TYPES.find((t) => t.value === feedback.type)?.label ?? feedback.type;
  const statusLabel = (feedback) => STATUSES.find((s) => s.value === feedback.status)?.label ?? feedback.status;
  const votesOf = (feedback) => votes.subscribe()[feedback.id]?.count ?? 0;
  const hasVoted = (feedback) => votes.subscribe()[feedback.id]?.voted === true;

  const voteOf = (feedback) => ({ count: feedback.votes, voted: feedback.voted });

  async function load() {
    const current = session;
    const request = ++latestLoad;
    try {
      const all = await service.getSharedFeedback();
      if (current !== session || request !== latestLoad) return;
      votes.update(Object.fromEntries(all.map((f) => [f.id, voteOf(f)])));
      items.update(all);
      loaded.update(true);
      error.update(null);
    } catch (e) {
      if (current === session && request === latestLoad) error.update(messageOf(e));
    }
  }

  /** Gives a thumbs up, or takes it back. */
  async function toggleVote(feedback) {
    if (voting.has(feedback.id)) return;
    const current = session;
    voting.add(feedback.id);
    try {
      const change = votes.peek()[feedback.id]?.voted ? service.unvote : service.vote;
      const updated = await change(feedback.id);
      if (current !== session) return;
      votes.update({ ...votes.peek(), [feedback.id]: voteOf(updated) });
      error.update(null);
    } catch (e) {
      if (current === session) error.update(messageOf(e));
    } finally {
      if (current === session) voting.delete(feedback.id);
    }
  }

  /** Call on logout. */
  function clear() {
    session++;
    voting.clear();
    items.update([]);
    votes.update({});
    loaded.update(false);
    onlyMine.update(false);
    error.update(null);
  }

  return {
    items,
    onlyMine,
    error,
    shown,
    count,
    mineCount,
    emptyMessage,
    typeLabel,
    statusLabel,
    votesOf,
    hasVoted,
    load,
    toggleVote,
    showAll: () => onlyMine.update(false),
    showMine: () => onlyMine.update(true),
    clear,
  };
}
