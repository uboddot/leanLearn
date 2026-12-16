import { State } from "../laf/index.js";
import { grammarLine, POS_CODES, posLabel } from "./dictionary.js";
import { SUGGEST_ERRORS } from "./ExampleDraftModel.js";
import { LANG } from "./FormsModel.js";
import { createTagInputModel } from "./TagInputModel.js";

/** as many as the backend accepts */
export const MAX_EXAMPLES = 20;
export const MAX_TRANSLATIONS = 20;

/** what `editing` holds while a new word is added */
const NEW_WORD = Object.freeze({ original: "", pos: null, translations: [], examples: [], tags: [] });

const same = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);

/** the trimmed values of a list of States, without blank ones */
const filled = (states) => states.map((s) => s.peek().trim()).filter((text) => text !== "");

/** compares translations by text, note and labels */
const key = (t) => JSON.stringify([t.text, t.note ?? null, t.labels ?? []]);

/**
 * Edits the text, part of speech, translations, example sentences and tags of one saved word at a time, or
 * adds a new word. The first translation is the main one; the order can be changed. Each translation has
 * a note; its usage labels come from the dictionary and are only shown. The pronunciation and grammar
 * can be filled from the dictionary, shown and cleared, but not typed. Shared by the word list and the
 * practice page.
 * @typedef {{
 *   original: string, pos: string | null, ipa?: string | null, grammar?: object | null,
 *   translations: {text: string, note: string | null, labels: string[]}[], examples: string[],
 *   tags: string[],
 * }} VociText
 * @typedef {{text: State, note: State, labels: string[]}} TranslationInput one row of translation inputs
 * @typedef {{
 *   available: () => boolean,
 *   suggestExample: (lang: string, vociId: string) => Promise<{sentence: string, translation: string}>,
 * }} ExampleAi for an example sentence the AI suggests; available says if the user may use AI features
 * @param {{
 *   updateVoci: (id: string, voci: VociText) => Promise<object>,
 *   createVoci?: (voci: VociText) => Promise<object>,
 *   getTags?: () => Promise<{name: string}[]>,
 * }} service
 * @param {(updated: object) => void} onSaved puts the saved word into the owner's lists
 * @param {(created: object) => void} [onCreated] puts a word added with openNew() into the owner's lists
 * @param {{lookup: (lang: string, word: string) => Promise<object[]>}} [dictionary] for "Fill from dictionary"
 * @param {ExampleAi} [ai] for an example sentence the AI suggests
 */
export function createWordEditor(service, onSaved, onCreated = () => {}, dictionary, ai) {
  const editing = new State(null); // the word being edited, NEW_WORD while adding one, or null
  const original = new State("");
  const pos = new State("");
  const ipa = new State(null);
  const grammar = new State(null);
  // one State per input, so typing in one does not re-render the list of inputs
  const translations = new State([]);
  const examples = new State([]);
  const busy = new State(false);
  const filling = new State(false);
  const suggesting = new State(false);
  const suggestion = new State(null); // {sentence, translation} the AI suggested last, until the editor opens again
  const error = new State(null);
  // the tags of the word, with suggestions from the user's tags; they reload after a save
  const tags = createTagInputModel(service.getTags && (() => service.getTags()));

  const canSave = () =>
    !busy.subscribe() &&
    original.subscribe().trim() !== "" &&
    translations.subscribe().some((t) => t.text.subscribe().trim() !== "");
  const canAddTranslation = () => translations.subscribe().length < MAX_TRANSLATIONS;
  /** the last input stays, so there is always one to type into */
  const canRemoveTranslation = () => translations.subscribe().length > 1;
  /**
   * @param {TranslationInput} translation one of `translations`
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

  /**
   * The parts of speech to choose from, "" for none; the word's own one is kept even if it is no
   * common one.
   * @returns {{value: string, label: string}[]}
   */
  const posOptions = () => {
    const current = pos.subscribe();
    const codes = current && !POS_CODES.includes(current) ? [...POS_CODES, current] : POS_CODES;
    return [{ value: "", label: "—" }, ...codes.map((code) => ({ value: code, label: posLabel(code) }))];
  };
  /** the filled in grammar without the part of speech, e.g. ["talon, taloa, taloja", "Kotus 1"] */
  const grammarParts = () => grammarLine({ grammar: grammar.subscribe() }, { withPos: false });
  /** whether there is a pronunciation or grammar to show and clear */
  const hasDictionaryInfo = () => ipa.subscribe() !== null || grammarParts().length > 0;
  const canFill = () => Boolean(dictionary) && !filling.subscribe() && original.subscribe().trim() !== "";
  /** whether the AI can suggest an example: for a saved word, for users with AI features, with room left */
  const canSuggest = () =>
    Boolean(ai?.available()) && !isNew() && editing.subscribe() !== null && !suggesting.subscribe() && canAddExample();
  /** @param {TranslationInput} translation @returns {string} its labels for display, "" if none */
  const labelsOf = (translation) => translation.labels.join(", ");

  /** @param {{text: string, note?: string | null, labels?: string[]}} t */
  const inputOf = (t) => ({ text: new State(t.text), note: new State(t.note ?? ""), labels: t.labels ?? [] });

  /**
   * @param {{id: string, original: string, pos?: string | null, ipa?: string | null, grammar?: object | null,
   *   translations?: {text: string, note?: string | null, labels?: string[]}[], examples?: string[]}} voci
   */
  function open(voci) {
    const list = voci.translations ?? [];
    original.update(voci.original);
    pos.update(voci.pos ?? "");
    ipa.update(voci.ipa ?? null);
    grammar.update(voci.grammar ?? null);
    translations.update((list.length > 0 ? list : [{ text: "" }]).map(inputOf));
    examples.update((voci.examples ?? []).map((sentence) => new State(sentence)));
    tags.set(voci.tags ?? []);
    tags.loadKnownOnce();
    suggestion.update(null);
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
    if (canAddTranslation()) translations.update([...translations.peek(), inputOf({ text: "" })]);
  }

  /** @param {TranslationInput} translation one of `translations` */
  function removeTranslation(translation) {
    if (canRemoveTranslation()) translations.update(translations.peek().filter((t) => t !== translation));
  }

  /**
   * Moves a translation one place up (-1) or down (+1); moved to the top it becomes the main one.
   * @param {TranslationInput} translation one of `translations`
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
   * Looks the word up and takes the part of speech, pronunciation and grammar of the entry with the
   * chosen part of speech, or of the first entry. The translations stay as they are.
   */
  async function fillFromDictionary() {
    if (!canFill()) return;
    const word = original.peek().trim();
    filling.update(true);
    try {
      const entries = await dictionary.lookup(LANG, word);
      const wanted = pos.peek().trim();
      const entry =
        entries.find((e) => e.lemma === word && e.pos === wanted) ??
        entries.find((e) => e.pos === wanted) ??
        entries.find((e) => e.lemma === word) ??
        entries[0];
      if (!entry) {
        error.update(`“${word}” is not in the dictionary.`);
        return;
      }
      pos.update(entry.pos ?? "");
      ipa.update(entry.ipa ?? null);
      grammar.update(entry.grammar ?? null);
      error.update(null);
    } catch (e) {
      error.update(e.message);
    } finally {
      filling.update(false);
    }
  }

  /**
   * Lets the AI write an example sentence for the saved word, in contrast to its other senses. It goes into
   * the first empty sentence input, or a new one, so it can be changed before saving.
   */
  async function suggestExample() {
    if (!canSuggest()) return;
    const voci = editing.peek();
    suggesting.update(true);
    try {
      const suggested = await ai.suggestExample(LANG, voci.id);
      if (editing.peek() !== voci) return; // closed or another word opened meanwhile
      const empty = examples.peek().find((e) => e.peek().trim() === "");
      if (empty) empty.update(suggested.sentence);
      else examples.update([...examples.peek(), new State(suggested.sentence)]);
      suggestion.update(suggested);
      error.update(null);
    } catch (e) {
      error.update(SUGGEST_ERRORS[e.status] ?? e.message);
    } finally {
      suggesting.update(false);
    }
  }

  /** removes the pronunciation and grammar, e.g. when the dictionary found the wrong word */
  function clearDictionaryInfo() {
    ipa.update(null);
    grammar.update(null);
  }

  /**
   * Saves (or adds the new word) and closes. Blank translations and sentences are dropped, a blank part
   * of speech or note is none. An unchanged saved word closes without a request.
   */
  async function save() {
    const voci = editing.peek();
    if (!voci || !canSave()) return;
    const adding = voci === NEW_WORD;
    const text = {
      original: original.peek().trim(),
      pos: pos.peek().trim() || null,
      ipa: ipa.peek(),
      grammar: grammar.peek(),
      translations: translations
        .peek()
        .map((t) => ({ text: t.text.peek().trim(), note: t.note.peek().trim() || null, labels: t.labels }))
        .filter((t) => t.text !== ""),
      examples: filled(examples.peek()),
      tags: tags.value(),
    };
    if (
      !adding &&
      text.original === voci.original &&
      text.pos === (voci.pos ?? null) &&
      text.ipa === (voci.ipa ?? null) &&
      JSON.stringify(text.grammar) === JSON.stringify(voci.grammar ?? null) &&
      same(text.translations.map(key), (voci.translations ?? []).map(key)) &&
      same(text.examples, voci.examples ?? []) &&
      same([...text.tags].sort(), [...(voci.tags ?? [])].sort())
    ) {
      close();
      return;
    }
    busy.update(true);
    try {
      if (adding) onCreated(await service.createVoci(text));
      else onSaved(await service.updateVoci(voci.id, text));
      tags.loadKnown(); // a new tag becomes a suggestion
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
    ipa,
    grammar,
    translations,
    examples,
    busy,
    filling,
    suggesting,
    suggestion,
    tags, // the tag input, see TagInputModel.js
    error,
    canSave,
    canAddTranslation,
    canRemoveTranslation,
    canMoveTranslation,
    canAddExample,
    isNew,
    posOptions,
    grammarParts,
    hasDictionaryInfo,
    canFill,
    canSuggest,
    labelsOf,
    open,
    openNew,
    close,
    addTranslation,
    removeTranslation,
    moveTranslation,
    addExample,
    removeExample,
    fillFromDictionary,
    suggestExample,
    clearDictionaryInfo,
    save,
  };
}
