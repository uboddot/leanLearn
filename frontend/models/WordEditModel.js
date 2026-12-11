import { State } from "../laf/index.js";
import { translationTexts } from "./dictionary.js";

/** as many as the backend accepts */
export const MAX_EXAMPLES = 20;
export const MAX_TRANSLATIONS = 20;

/** what `editing` holds while a new word is added */
const NEW_WORD = Object.freeze({ original: "", pos: null, translations: [], examples: [] });

const same = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);

/** the trimmed values of a list of States, without blank ones */
const filled = (states) => states.map((s) => s.peek().trim()).filter((text) => text !== "");

/**
 * Edits the text, part of speech, translations and example sentences of one saved word at a time, or
 * adds a new word. The first translation is the main one; the order can be changed. Shared by the word
 * list and the practice page.
 * @typedef {{original: string, pos: string | null, translations: {text: string}[], examples: string[]}} VociText
 * @param {{
 *   updateVoci: (id: string, voci: VociText) => Promise<object>,
 *   createVoci?: (voci: VociText) => Promise<object>,
 * }} service
 * @param {(updated: object) => void} onSaved puts the saved word into the owner's lists
 * @param {(created: object) => void} [onCreated] puts a word added with openNew() into the owner's lists
 */
export function createWordEditor(service, onSaved, onCreated = () => {}) {
  const editing = new State(null); // the word being edited, NEW_WORD while adding one, or null
  const original = new State("");
  const pos = new State("");
  // one State per translation and per sentence, so typing in one does not re-render the list of inputs
  const translations = new State([]);
  const examples = new State([]);
  const busy = new State(false);
  const error = new State(null);

  const canSave = () =>
    !busy.subscribe() &&
    original.subscribe().trim() !== "" &&
    translations.subscribe().some((t) => t.subscribe().trim() !== "");
  const canAddTranslation = () => translations.subscribe().length < MAX_TRANSLATIONS;
  /** the last input stays, so there is always one to type into */
  const canRemoveTranslation = () => translations.subscribe().length > 1;
  /**
   * @param {State} translation one of `translations`
   * @param {-1 | 1} by up or down
   */
  const canMoveTranslation = (translation, by) => {
    const list = translations.subscribe();
    const to = list.indexOf(translation) + by;
    return list.includes(translation) && to >= 0 && to < list.length;
  };
  const canAddExample = () => examples.subscribe().length < MAX_EXAMPLES;
  /** whether the editor adds a new word instead of changing a saved one */
  const isNew = () => editing.subscribe() === NEW_WORD;

  /** @param {{id: string, original: string, pos?: string | null, translations?: {text: string}[], examples?: string[]}} voci */
  function open(voci) {
    const texts = translationTexts(voci);
    original.update(voci.original);
    pos.update(voci.pos ?? "");
    translations.update((texts.length > 0 ? texts : [""]).map((text) => new State(text)));
    examples.update((voci.examples ?? []).map((sentence) => new State(sentence)));
    error.update(null);
    editing.update(voci);
  }

  /** opens the editor empty, to add a new word */
  function openNew() {
    open(NEW_WORD);
  }

  function close() {
    editing.update(null);
    error.update(null);
  }

  function addTranslation() {
    if (canAddTranslation()) translations.update([...translations.peek(), new State("")]);
  }

  /** @param {State} translation one of `translations` */
  function removeTranslation(translation) {
    if (canRemoveTranslation()) translations.update(translations.peek().filter((t) => t !== translation));
  }

  /**
   * Moves a translation one place up (-1) or down (+1); moved to the top it becomes the main one.
   * @param {State} translation one of `translations`
   * @param {-1 | 1} by
   */
  function moveTranslation(translation, by) {
    if (!canMoveTranslation(translation, by)) return;
    const list = [...translations.peek()];
    const from = list.indexOf(translation);
    [list[from], list[from + by]] = [list[from + by], list[from]];
    translations.update(list);
  }

  function addExample() {
    if (canAddExample()) examples.update([...examples.peek(), new State("")]);
  }

  /** @param {State} example one of `examples` */
  function removeExample(example) {
    examples.update(examples.peek().filter((e) => e !== example));
  }

  /**
   * Saves (or adds the new word) and closes. Blank translations and sentences are dropped, a blank part
   * of speech is none. An unchanged saved word closes without a request.
   */
  async function save() {
    const voci = editing.peek();
    if (!voci || !canSave()) return;
    const adding = voci === NEW_WORD;
    const texts = filled(translations.peek());
    const text = {
      original: original.peek().trim(),
      pos: pos.peek().trim() || null,
      translations: texts.map((t) => ({ text: t })),
      examples: filled(examples.peek()),
    };
    if (
      !adding &&
      text.original === voci.original &&
      text.pos === (voci.pos ?? null) &&
      same(texts, translationTexts(voci)) &&
      same(text.examples, voci.examples ?? [])
    ) {
      close();
      return;
    }
    busy.update(true);
    try {
      if (adding) onCreated(await service.createVoci(text));
      else onSaved(await service.updateVoci(voci.id, text));
      close();
    } catch (e) {
      error.update(e.message);
    } finally {
      busy.update(false);
    }
  }

  return {
    editing,
    original,
    pos,
    translations,
    examples,
    busy,
    error,
    canSave,
    canAddTranslation,
    canRemoveTranslation,
    canMoveTranslation,
    canAddExample,
    isNew,
    open,
    openNew,
    close,
    addTranslation,
    removeTranslation,
    moveTranslation,
    addExample,
    removeExample,
    save,
  };
}
