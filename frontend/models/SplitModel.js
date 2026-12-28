import { State } from "../laf/index.js";
import { shown } from "./dictionary.js";
import { createExampleDraft } from "./ExampleDraftModel.js";

/**
 * Splits one word in two steps. First the user ticks the translations that move to a new sense, which is
 * practised on its own: at least one is ticked and at least one stays. "Next" splits the word. Then the
 * user can add an example sentence to each of the two senses, typed or suggested by the AI, so practice
 * can tell them apart, or skip that.
 * @param {(id: string, positions: number[]) => Promise<{source: object, created: object}>} split saves the
 *   split; throws on failure
 * @param {import("./ExampleDraftModel.js").ExampleDraftDeps} [exampleDeps] for the example sentences
 */
export function createSplitModel(split, exampleDeps) {
  const editing = new State(null); // the word being split, or null
  const step = new State("choose"); // "choose" the translations, then "examples"
  const chosen = new State(new Set()); // positions of the translations that move, from 0
  const drafts = new State([]); // the example drafts of the two senses, after the split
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
  const isChoosing = () => step.subscribe() === "choose";
  /** whether there is a sentence to save and nothing is being saved */
  const canSaveExamples = () =>
    !busy.subscribe() &&
    drafts.subscribe().some((draft) => draft.hasText()) &&
    drafts.subscribe().every((draft) => !draft.busy.subscribe());

  /** @param {{id: string, translations: object[]}} voci */
  function open(voci) {
    chosen.update(new Set());
    drafts.update([]);
    step.update("choose");
    error.update(null);
    editing.update(voci);
  }

  function close() {
    editing.update(null);
    drafts.update([]);
    step.update("choose");
    error.update(null);
  }

  /** ticks or unticks the translation at a position */
  function toggle(position) {
    const positions = new Set(chosen.peek());
    if (!positions.delete(position)) positions.add(position);
    chosen.update(positions);
  }

  /** Splits the word and goes on to its example sentences; on failure the dialog stays with the error. */
  async function next() {
    const voci = editing.peek();
    if (!voci || !canSplit()) return;
    busy.update(true);
    try {
      const { source, created } = await split(voci.id, [...chosen.peek()].sort((a, b) => a - b));
      error.update(null);
      if (!exampleDeps) {
        close();
        return;
      }
      drafts.update([source, created].map((sense) => createExampleDraft(sense, exampleDeps)));
      step.update("examples");
    } catch (e) {
      error.update(e.message);
    } finally {
      busy.update(false);
    }
  }

  /** Adds the typed sentences to their senses and closes; a failed one keeps the dialog open with its error. */
  async function saveExamples() {
    if (!canSaveExamples()) return;
    busy.update(true);
    try {
      const results = await Promise.all(drafts.peek().filter((draft) => draft.hasText()).map((d) => d.save()));
      if (results.every(Boolean)) close();
    } finally {
      busy.update(false);
    }
  }

  return {
    editing,
    step,
    drafts,
    busy,
    error,
    translations,
    isChosen,
    canSplit,
    isChoosing,
    canSaveExamples,
    open,
    close,
    toggle,
    next,
    saveExamples,
  };
}
