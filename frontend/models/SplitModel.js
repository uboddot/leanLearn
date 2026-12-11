import { State } from "../laf/index.js";
import { shown } from "./dictionary.js";

/**
 * Splits one word: the user ticks the translations that move to a new sense, which is practised on its
 * own. At least one translation is ticked and at least one stays.
 * @param {(id: string, positions: number[]) => Promise<unknown>} split saves the split; throws on failure
 */
export function createSplitModel(split) {
  const editing = new State(null); // the word being split, or null
  const chosen = new State(new Set()); // positions of the translations that move, from 0
  const busy = new State(false);
  const error = new State(null);

  /** the translations of the word, ready to show with their notes and labels */
  const translations = () => (editing.subscribe()?.translations ?? []).map(shown);
  /** @param {number} position */
  const isChosen = (position) => chosen.subscribe().has(position);
  const canSplit = () => {
    const count = chosen.subscribe().size;
    return !busy.subscribe() && count > 0 && count < translations().length;
  };

  /** @param {{id: string, translations: object[]}} voci */
  function open(voci) {
    chosen.update(new Set());
    error.update(null);
    editing.update(voci);
  }

  function close() {
    editing.update(null);
    error.update(null);
  }

  /** ticks or unticks the translation at a position */
  function toggle(position) {
    const positions = new Set(chosen.peek());
    if (!positions.delete(position)) positions.add(position);
    chosen.update(positions);
  }

  /** Saves the split and closes; on failure the dialog stays open with the error. */
  async function save() {
    const voci = editing.peek();
    if (!voci || !canSplit()) return;
    busy.update(true);
    try {
      await split(voci.id, [...chosen.peek()].sort((a, b) => a - b));
      close();
    } catch (e) {
      error.update(e.message);
    } finally {
      busy.update(false);
    }
  }

  return { editing, busy, error, translations, isChosen, canSplit, open, close, toggle, save };
}
