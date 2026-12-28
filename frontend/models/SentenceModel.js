import { State } from "../laf/index.js";
import { LANG } from "./FormsModel.js";
import { LEVELS } from "./PracticeModel.js";

const ALL_LEVELS = LEVELS.map(({ level }) => level);

const MESSAGES = {
  403: "AI features are not enabled for your account.",
  422: "You have no words at the chosen levels.",
  429: "You have used up today's AI requests. Try again tomorrow.",
  502: "The AI could not write a sentence. Try again.",
  503: "AI features are switched off on this server.",
};

/**
 * Presentation model of practicing with sentences the LLM writes from the user's words:
 * read the sentence, reveal its translation, save it as a phrase, get the next one.
 * @param {{generateSentence: (lang: string, levels: number[]) => Promise<object>}} service
 * @param {() => boolean} isAvailable whether the user may use AI features; may subscribe to a State
 * @param {{createPhrase: (phrase: object) => Promise<object>}} [phraseService] saves a sentence as a phrase
 */
export function createSentenceModel(service, isAvailable, phraseService) {
  const open = new State(false);
  const levels = new State(ALL_LEVELS); // the levels the words are taken from, sorted
  const sentence = new State(null); // {sentence, translation, words} or null
  const revealed = new State(false);
  const loading = new State(false);
  const error = new State(null);
  const saving = new State(false);
  const saved = new State(false); // whether the shown sentence was saved as a phrase
  let latest = 0; // only the newest request may write its sentence

  const available = () => isAvailable();
  const isSelected = (level) => levels.subscribe().includes(level);
  const canGenerate = () => levels.subscribe().length > 0 && !loading.subscribe();
  const canSave = () =>
    phraseService !== undefined &&
    sentence.subscribe() !== null &&
    !loading.subscribe() &&
    !saving.subscribe() &&
    !saved.subscribe();

  function toggleLevel(level) {
    const current = levels.peek();
    levels.update(
      current.includes(level)
        ? current.filter((l) => l !== level)
        : [...current, level].sort((a, b) => a - b),
    );
  }

  async function next() {
    if (levels.peek().length === 0 || loading.peek()) return;
    const request = ++latest;
    loading.update(true);
    error.update(null);
    revealed.update(false);
    saved.update(false);
    try {
      const written = await service.generateSentence(LANG, levels.peek());
      if (request === latest) sentence.update(written);
    } catch (e) {
      if (request === latest) error.update(MESSAGES[e.status] ?? e.message);
    } finally {
      if (request === latest) loading.update(false);
    }
  }

  async function start() {
    if (!available()) return;
    open.update(true);
    sentence.update(null);
    await next();
  }

  function reveal() {
    revealed.update(true);
  }

  /** Saves the shown sentence with its translation as a plain phrase, once. */
  async function saveAsPhrase() {
    if (!canSave()) return;
    const shown = sentence.peek();
    saving.update(true);
    error.update(null);
    try {
      await phraseService.createPhrase({
        title: null,
        lines: [{ speaker: null, text: shown.sentence, translation: shown.translation }],
      });
      // the practice may have moved on to another sentence meanwhile
      if (sentence.peek() === shown) saved.update(true);
    } catch (e) {
      if (sentence.peek() === shown) error.update(`The phrase could not be saved. ${e.message}`);
    } finally {
      saving.update(false);
    }
  }

  /** Back to choosing a level; the chosen levels stay. */
  function close() {
    latest++;
    open.update(false);
    sentence.update(null);
    revealed.update(false);
    loading.update(false);
    error.update(null);
    saved.update(false);
  }

  function clear() {
    close();
    levels.update(ALL_LEVELS);
  }

  return {
    open,
    levels,
    sentence,
    revealed,
    loading,
    error,
    saving,
    saved,
    available,
    isSelected,
    canGenerate,
    canSave,
    toggleLevel,
    start,
    next,
    reveal,
    saveAsPhrase,
    close,
    clear,
  };
}
