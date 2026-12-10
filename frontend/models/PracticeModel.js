import { State } from "../laf/index.js";
import { createSavedWordForms } from "./FormsModel.js";
import { createWordEditor } from "./WordEditModel.js";

export const LEVELS = [
  { level: 1, label: "Unknown" },
  { level: 2, label: "Learning" },
  { level: 3, label: "Familiar" },
  { level: 4, label: "Well practiced" },
];

const NO_RESULTS = { KNOWN: 0, STAY: 0, RESET: 0 };

/** Fisher-Yates shuffle into a new array. */
function shuffleCopy(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Presentation model of the practice page: choose a level, go through its words
 * in random order, then see a summary.
 * @param {{
 *   getVocis: () => Promise<object[]>,
 *   practiceVoci: (id: string, result: "KNOWN" | "STAY" | "RESET") => Promise<object>,
 *   updateVoci: (id: string, voci: {original: string, translation: string}) => Promise<object>,
 * }} service
 * @param {{forms: (lang: string, word: string) => Promise<object[]>}} [dictionary] for the forms of a word
 * @param {(items: object[]) => object[]} shuffle injectable for tests
 */
export function createPracticeModel(service, dictionary, shuffle = shuffleCopy) {
  const words = new State([]); // all words of the user, for the counts per level
  const level = new State(null); // the level being practiced, null while choosing
  const queue = new State([]); // the words of the running session
  const index = new State(0);
  const revealed = new State(false);
  const busy = new State(false);
  const results = new State(NO_RESULTS);
  const error = new State(null);
  const forms = createSavedWordForms(dictionary);
  const replace = (list, updated) => list.map((w) => (w.id === updated.id ? updated : w));
  // the session goes on with the edited word; its level is unchanged
  const edit = createWordEditor(service, (updated) => {
    words.update(replace(words.peek(), updated));
    queue.update(replace(queue.peek(), updated));
  });

  /** "choose" | "practice" | "done" */
  const phase = () => {
    if (level.subscribe() === null) return "choose";
    return index.subscribe() < queue.subscribe().length ? "practice" : "done";
  };
  const current = () => queue.subscribe()[index.subscribe()] ?? null;
  /** example sentences of the current word; the view shows them with the translation */
  const currentExamples = () => current()?.examples ?? [];
  const countAt = (lvl) => words.subscribe().filter((w) => w.level === lvl).length;
  const progress = () => `${index.subscribe() + 1} / ${queue.subscribe().length}`;

  /** {voci, forms} of the shown forms or null; the translation stays hidden until revealed */
  const shownForms = () => {
    const shown = forms.shown.subscribe();
    if (!shown || revealed.subscribe()) return shown;
    return { ...shown, voci: { ...shown.voci, translation: null } };
  };

  /** shows the forms of the current word; resolves once they are loaded */
  async function showForms() {
    const word = queue.peek()[index.peek()];
    if (word) await forms.show(word);
  }

  async function load() {
    try {
      words.update(await service.getVocis());
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  function start(lvl) {
    const selected = words.peek().filter((w) => w.level === lvl);
    if (selected.length === 0) return;
    queue.update(shuffle(selected));
    index.update(0);
    revealed.update(false);
    results.update(NO_RESULTS);
    error.update(null);
    level.update(lvl);
  }

  function reveal() {
    revealed.update(true);
  }

  /** @param {"KNOWN" | "STAY" | "RESET"} result */
  async function answer(result) {
    const word = queue.peek()[index.peek()];
    if (!word || !revealed.peek() || busy.peek()) return;
    busy.update(true);
    try {
      const updated = await service.practiceVoci(word.id, result);
      words.update(replace(words.peek(), updated));
      results.update({ ...results.peek(), [result]: results.peek()[result] + 1 });
      error.update(null);
      revealed.update(false);
      index.update(index.peek() + 1);
    } catch (e) {
      error.update(e.message);
    } finally {
      busy.update(false);
    }
  }

  /** Back to choosing a level, from a running session or the summary. */
  function back() {
    level.update(null);
    queue.update([]);
    index.update(0);
    revealed.update(false);
    error.update(null);
  }

  /** opens the editor for the current word */
  function editCurrent() {
    const word = queue.peek()[index.peek()];
    if (word) edit.open(word);
  }

  function clear() {
    forms.clear();
    edit.close();
    back();
    words.update([]);
    results.update(NO_RESULTS);
  }

  return {
    words,
    level,
    revealed,
    busy,
    results,
    error,
    phase,
    current,
    currentExamples,
    countAt,
    progress,
    shownForms,
    load,
    start,
    reveal,
    answer,
    back,
    showForms,
    closeForms: forms.close,
    edit, // the word editor, see WordEditModel.js
    editCurrent,
    clear,
  };
}
