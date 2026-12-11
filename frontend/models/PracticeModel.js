import { State } from "../laf/index.js";
import {
  firstTranslation,
  grammarLine,
  mainTranslation,
  moreLabel,
  otherTranslations,
  posLabel,
  senseNumber,
  sensesOf,
} from "./dictionary.js";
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

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Splits a sentence into parts, marking every occurrence of the word as bold, case-insensitively. The
 * whole surrounding word is marked, so an inflected form counts: "talo" marks "talossa". A form with a
 * changed stem (käsi -> käden) is not found and stays plain.
 * @param {string} sentence
 * @param {string} word
 * @returns {{text: string, bold: boolean}[]}
 */
export function highlight(sentence, word) {
  const needle = word.trim();
  if (needle === "") return [{ text: sentence, bold: false }];
  const pattern = new RegExp(`[\\p{L}\\p{M}\\p{N}]*${escapeRegExp(needle)}[\\p{L}\\p{M}\\p{N}]*`, "giu");
  const parts = [];
  let end = 0;
  for (const match of sentence.matchAll(pattern)) {
    if (match.index > end) parts.push({ text: sentence.slice(end, match.index), bold: false });
    parts.push({ text: match[0], bold: true });
    end = match.index + match[0].length;
  }
  if (end < sentence.length) parts.push({ text: sentence.slice(end), bold: false });
  return parts;
}

/**
 * Presentation model of the practice page: choose a level, go through its words
 * in random order, then see a summary. A card shows either the word or one of its example sentences;
 * revealed, it shows the main translation and, on request, the other ones.
 * @param {{
 *   getVocis: () => Promise<object[]>,
 *   practiceVoci: (id: string, result: "KNOWN" | "STAY" | "RESET") => Promise<object>,
 *   updateVoci: (id: string, voci: import("./WordEditModel.js").VociText) => Promise<object>,
 * }} service
 * @param {{
 *   forms: (lang: string, word: string) => Promise<object[]>,
 *   lookup?: (lang: string, word: string) => Promise<object[]>,
 * }} [dictionary] for the forms of a word and for filling a word from the dictionary
 * @param {(items: object[]) => object[]} shuffle injectable for tests
 * @param {() => number} random in [0, 1), picks the sentence of a card; injectable for tests
 * @param {import("./WordEditModel.js").ExampleAi} [ai] for example sentences the AI suggests in the editor
 */
export function createPracticeModel(service, dictionary, shuffle = shuffleCopy, random = Math.random, ai) {
  const words = new State([]); // all words of the user, for the counts per level and the other senses
  const level = new State(null); // the level being practiced, null while choosing
  const queue = new State([]); // the words of the running session
  const index = new State(0);
  const revealed = new State(false);
  const allTranslations = new State(false); // whether the revealed card shows all translations; new per card
  const busy = new State(false);
  const results = new State(NO_RESULTS);
  const error = new State(null);
  const prompt = new State("word"); // what a card shows: "word" | "sentence"; kept between sessions
  const sentencePick = new State(0); // in [0, 1), chooses the sentence of the card; new per card
  const forms = createSavedWordForms(dictionary);
  const replace = (list, updated) => list.map((w) => (w.id === updated.id ? updated : w));
  // the session goes on with the edited word; its level is unchanged
  const edit = createWordEditor(
    service,
    (updated) => {
      words.update(replace(words.peek(), updated));
      queue.update(replace(queue.peek(), updated));
    },
    undefined,
    dictionary,
    ai,
  );

  /** "choose" | "practice" | "done" */
  const phase = () => {
    if (level.subscribe() === null) return "choose";
    return index.subscribe() < queue.subscribe().length ? "practice" : "done";
  };
  const current = () => queue.subscribe()[index.subscribe()] ?? null;
  /** all senses of the current word, the current one included, in their order */
  const currentSenses = () => (current() ? sensesOf(words.subscribe(), current().original) : []);
  /** "sense 2 of 2" before the reveal, so the user knows which meaning is asked; "" for a word with one sense */
  const currentSenseLabel = () => {
    const count = currentSenses().length;
    return count > 1 ? `sense ${senseNumber(words.subscribe(), current())} of ${count}` : "";
  };
  /**
   * Which meaning a card of a word with several senses asks for, as the sense's first example sentence with
   * the word in bold: `as in "Aurinko paistaa."`. Null for a word with one sense, a sense without examples
   * (then the card says "sense 2 of 2") or a card that shows a sentence already.
   * @returns {{text: string, bold: boolean}[] | null}
   */
  const currentSenseExample = () => {
    const example = currentExamples()[0];
    if (currentSenses().length < 2 || !example || cardSentence()) return null;
    return highlight(example, current().original);
  };
  /** the main translations of the word's other senses, shown after the reveal so the answer is clear */
  const currentOtherSenses = () =>
    currentSenses()
      .filter((sense) => sense.id !== current().id)
      .map(mainTranslation)
      .filter(Boolean);
  /** example sentences of the current word; the view shows them with the translation */
  const currentExamples = () => current()?.examples ?? [];
  /**
   * The sentence shown instead of the word, split into parts with the word in bold; null when the card
   * shows the word, also for a word without sentences. Stays the same for a card, also after an edit.
   * @returns {{text: string, bold: boolean}[] | null}
   */
  const cardSentence = () => {
    const examples = currentExamples();
    if (prompt.subscribe() !== "sentence" || examples.length === 0) return null;
    const sentence = examples[Math.floor(sentencePick.subscribe() * examples.length)];
    return highlight(sentence, current().original);
  };
  /** in sentence mode, the current word has no sentence to show */
  const noSentence = () => prompt.subscribe() === "sentence" && currentExamples().length === 0;

  /** the first translation of the current word, shown large once revealed */
  const currentTranslation = () => mainTranslation(current());
  /** the main translation of the current word with its note and labels, null if there is none */
  const currentFirstTranslation = () => firstTranslation(current());
  /** the part of speech of the current word, spelled out; shown before the reveal */
  const currentPos = () => (current()?.pos ? posLabel(current().pos) : "");
  /** the grammar of the current word, shown after the reveal; the pos is shown already */
  const currentGrammar = () => grammarLine(current(), { withPos: false });
  /** the current word's other translations with their notes and labels, in their order */
  const currentOtherTranslations = () => otherTranslations(current());
  const hasMoreTranslations = () => currentOtherTranslations().length > 0;
  /** "+2 more" or "Show less" */
  const moreTranslationsLabel = () => moreLabel(current(), allTranslations.subscribe());

  /** shows or hides the other translations of the current card */
  function toggleAllTranslations() {
    allTranslations.update(!allTranslations.peek());
  }

  /** @param {"word" | "sentence"} mode */
  function setPrompt(mode) {
    prompt.update(mode);
  }
  const countAt = (lvl) => words.subscribe().filter((w) => w.level === lvl).length;
  /** 1-based number of the current card, for the progress bar */
  const cardNumber = () => Math.min(index.subscribe() + 1, queue.subscribe().length);
  const cardCount = () => queue.subscribe().length;
  const progress = () => `${cardNumber()} / ${cardCount()}`;
  /** "Level 1 · Unknown" for the running session, "" while choosing */
  const levelLabel = () => {
    const found = LEVELS.find((l) => l.level === level.subscribe());
    return found ? `Level ${found.level} · ${found.label}` : "";
  };
  let requested = null; // a level to start once the words are loaded, see request()

  /** {voci, forms, translation} of the shown forms or null; the translation is null until revealed */
  const shownForms = () => {
    const shown = forms.shown.subscribe();
    if (!shown) return null;
    return { ...shown, translation: revealed.subscribe() ? mainTranslation(shown.voci) : null };
  };

  /** shows the forms of the current word; resolves once they are loaded */
  async function showForms() {
    const word = queue.peek()[index.peek()];
    if (word) await forms.show(word);
  }

  /** Loads the words; starts the level asked for with request(), if any. */
  async function load() {
    try {
      words.update(await service.getVocis());
      error.update(null);
    } catch (e) {
      error.update(e.message);
      return;
    }
    if (requested !== null) {
      const lvl = requested;
      requested = null;
      back();
      start(lvl);
    }
  }

  /**
   * Asks to practice a level as soon as the words are loaded, e.g. from the home page before the
   * practice page opens and loads them.
   * @param {number} lvl
   */
  function request(lvl) {
    requested = lvl;
  }

  function start(lvl) {
    const selected = words.peek().filter((w) => w.level === lvl);
    if (selected.length === 0) return;
    queue.update(shuffle(selected));
    sentencePick.update(random());
    index.update(0);
    revealed.update(false);
    allTranslations.update(false);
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
      allTranslations.update(false);
      sentencePick.update(random());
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
    allTranslations.update(false);
    error.update(null);
  }

  /** opens the editor for the current word */
  function editCurrent() {
    const word = queue.peek()[index.peek()];
    if (word) edit.open(word);
  }

  function clear() {
    requested = null;
    forms.clear();
    edit.close();
    back();
    words.update([]);
    results.update(NO_RESULTS);
    prompt.update("word");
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
    prompt,
    cardSentence,
    noSentence,
    allTranslations,
    currentTranslation,
    currentFirstTranslation,
    currentSenseLabel,
    currentSenseExample,
    currentOtherSenses,
    currentPos,
    currentGrammar,
    currentOtherTranslations,
    hasMoreTranslations,
    moreTranslationsLabel,
    toggleAllTranslations,
    setPrompt,
    countAt,
    cardNumber,
    cardCount,
    progress,
    levelLabel,
    shownForms,
    load,
    request,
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
