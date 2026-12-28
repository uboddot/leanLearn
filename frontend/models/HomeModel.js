import { State } from "../laf/index.js";

/**
 * Presentation model of the home page: a greeting with the word counts, the words per level with a
 * way into practicing them, a form to add a word with one translation, and the entry to practicing
 * with sentences.
 * The word search on the page uses the search model directly.
 * @param {{
 *   vociList: {vocis: State, addWord: (voci: {original: string, translations: {text: string}[]}) => Promise<object>},
 *   practice: {request: (level: number) => void},
 *   sentences: {available: () => boolean, start: () => Promise<void>},
 *   navigate: (page: string) => void,
 * }} deps the word list, practice and sentence models, and a way to open another page
 */
export function createHomeModel({ vociList, practice, sentences, navigate }) {
  const original = new State("");
  const translation = new State("");
  const busy = new State(false);
  const error = new State(null);
  const added = new State(null); // the word saved last, for a short confirmation

  const total = () => vociList.vocis.subscribe().length;
  const countAt = (level) => vociList.vocis.subscribe().filter((voci) => voci.level === level).length;

  /** "Hei! You have 48 words saved, 12 of them still unknown." */
  const greeting = () => {
    const all = total();
    if (all === 0) return "Hei! Your word list is still empty. Look up a word to start it.";
    const unknown = countAt(1);
    const words = all === 1 ? "1 word" : `${all} words`;
    return `Hei! You have ${words} saved, ${unknown === 0 ? "none" : unknown} of them still unknown.`;
  };

  const canAdd = () =>
    !busy.subscribe() && original.subscribe().trim() !== "" && translation.subscribe().trim() !== "";

  async function add() {
    if (!canAdd()) return;
    busy.update(true);
    try {
      const created = await vociList.addWord({
        original: original.peek().trim(),
        translations: [{ text: translation.peek().trim() }],
      });
      original.update("");
      translation.update("");
      added.update(created.original);
      error.update(null);
    } catch (e) {
      error.update(e.message);
    } finally {
      busy.update(false);
    }
  }

  const canPractice = (level) => countAt(level) > 0;

  /** Opens the practice page and starts the level there once its words are loaded. */
  function practiceLevel(level) {
    if (!canPractice(level)) return;
    practice.request(level);
    navigate("practice");
  }

  const sentencesAvailable = () => sentences.available();

  /** Opens the practice page with sentences written by the AI. */
  function practiceSentences() {
    if (!sentences.available()) return;
    navigate("practice");
    sentences.start();
  }

  function clear() {
    original.update("");
    translation.update("");
    busy.update(false);
    error.update(null);
    added.update(null);
  }

  return {
    original,
    translation,
    busy,
    error,
    added,
    total,
    countAt,
    greeting,
    canAdd,
    add,
    canPractice,
    practiceLevel,
    sentencesAvailable,
    practiceSentences,
    clear,
  };
}
