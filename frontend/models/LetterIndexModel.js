import { State } from "../laf/index.js";

/** the letters of the Finnish alphabet, as the index always shows them; Å, Ä and Ö after Z */
export const ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ"];

/** in the order of the letter groups: Finnish order, "#" last (see groupByLetter in VociListModel.js) */
const byLetter = (a, b) => (a === "#") - (b === "#") || a.localeCompare(b, "fi");

/**
 * @typedef {{letter: string, hasWords: boolean}} IndexLetter
 * @typedef {{key: string, top: number, bottom: number}} GroupPosition where a group is on the screen, in pixels
 *   from the top of the viewport
 */

/**
 * Presentation model of the A–Z index beside a list grouped by first letter: every letter of the alphabet, the
 * ones with words to jump to, and the letter the list is scrolled to. The view reports where the groups are on
 * the screen ({@link follow}) and scrolls to a letter that was picked ({@link jumpTo}).
 * @param {() => {key: string}[]} groups the letter groups of the list, as it shows them
 * @param {() => boolean} [enabled] whether the list is grouped by letter now
 */
export function createLetterIndex(groups, enabled = () => true) {
  const current = new State(null);
  /** the letter picked last, kept as current while its group is on the screen */
  let pinned = null;

  const keys = () => groups().map((group) => group.key);

  /** whether the index is shown: the list is grouped by letter and has words */
  const shown = () => enabled() && keys().length > 0;

  /**
   * @returns {IndexLetter[]} the whole alphabet, plus the first letters outside it the list has, like É or "#", in
   *   the order of the groups
   */
  const letters = () => {
    const present = new Set(keys());
    return [...new Set([...ALPHABET, ...present])]
      .sort(byLetter)
      .map((letter) => ({ letter, hasWords: present.has(letter) }));
  };

  /** whether the list is at this letter; none is until the view reports where the groups are */
  const isCurrent = (letter) => current.subscribe() === letter;

  /** makes a letter current; the view scrolls to its group */
  function jumpTo(letter) {
    pinned = letter;
    current.update(letter);
  }

  /**
   * Follows the scrolling: the current letter is the last group whose top is above `line`, or the first group
   * if none is. A letter just jumped to stays current while its group is on the screen, as the last groups
   * cannot scroll up to the line.
   * @param {GroupPosition[]} positions the groups in their order
   * @param {number} line where on the screen a group starts to count, in pixels from the top
   * @param {number} height the height of the screen
   */
  function follow(positions, line, height) {
    const jumped = positions.find((position) => position.key === pinned);
    if (jumped && jumped.top < height && jumped.bottom > 0) return;
    pinned = null;
    const passed = positions.filter((position) => position.top <= line);
    current.update((passed.at(-1) ?? positions[0])?.key ?? null);
  }

  function clear() {
    pinned = null;
    current.update(null);
  }

  return { current, shown, letters, isCurrent, jumpTo, follow, clear };
}
