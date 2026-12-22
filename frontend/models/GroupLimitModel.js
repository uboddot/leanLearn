import { State } from "../laf/index.js";

/** how many headwords of a group are shown before the user asks for all of them */
export const GROUP_LIMIT = 10;

/** @typedef {import("./VociListModel.js").HeadwordGroup} HeadwordGroup */

/**
 * Presentation model of long groups in a word list: only the first headwords of a group are shown, the rest once
 * the user opens the group, so a list of a thousand words does not render them all up front.
 * @param {number} [limit] how many headwords a closed group shows
 */
export function createGroupLimit(limit = GROUP_LIMIT) {
  /** whether each group is open, by key; a state per group, so opening one does not render the others again */
  const open = new Map();

  const stateOf = (key) => {
    if (!open.has(key)) open.set(key, new State(false));
    return open.get(key);
  };

  /** @param {HeadwordGroup} group the headwords that are always shown */
  const first = (group) => group.headwords.slice(0, limit);
  /** @param {HeadwordGroup} group the headwords shown only while the group is open */
  const rest = (group) => group.headwords.slice(limit);

  const isOpen = (key) => stateOf(key).subscribe();

  /** shows or hides the rest of a group */
  function toggle(key) {
    const state = stateOf(key);
    state.update(!state.peek());
  }

  /** "Show all 87" while the group is closed, "Show less" while it is open */
  const label = (group) => (isOpen(group.key) ? "Show less" : `Show all ${group.headwords.length}`);

  /** closes all groups; keeps their states, as groups on the screen stay subscribed to them */
  function clear() {
    open.forEach((state) => state.update(false));
  }

  return { first, rest, isOpen, toggle, label, clear };
}
