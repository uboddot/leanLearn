import { State } from "../laf/index.js";
import { createFormsModel, LANG } from "./FormsModel.js";

/**
 * Presentation model of the word list.
 * @param {{
 *   getVocis: () => Promise<object[]>,
 *   createVoci: (voci: {original: string, translation: string}) => Promise<object>,
 *   deleteVoci: (id: string) => Promise<void>,
 * }} service
 * @param {{forms: (lang: string, word: string) => Promise<object[]>}} [dictionary] for the forms of a word
 */
export function createVociListModel(service, dictionary) {
  const vocis = new State([]);
  const error = new State(null);
  const original = new State("");
  const translation = new State("");
  const shownForms = new State(null); // {voci, forms} whose forms are shown, or null
  let formsByWord = new Map(); // forms models, so a word's forms load only once

  const canAdd = () =>
    original.subscribe().trim() !== "" && translation.subscribe().trim() !== "";

  async function load() {
    try {
      vocis.update(await service.getVocis());
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  /**
   * Saves a word and appends it to the list. Throws if the service fails.
   * @param {{original: string, translation: string}} voci
   */
  async function addWord(voci) {
    const created = await service.createVoci(voci);
    vocis.update([...vocis.peek(), created]);
    return created;
  }

  /** @returns {boolean} whether this exact word and translation is in the list */
  const contains = (original, translation) =>
    vocis
      .subscribe()
      .some((voci) => voci.original === original && voci.translation === translation);

  async function add() {
    if (!canAdd()) return;
    try {
      await addWord({
        original: original.peek().trim(),
        translation: translation.peek().trim(),
      });
      original.update("");
      translation.update("");
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  async function remove(id) {
    try {
      await service.deleteVoci(id);
      vocis.update(vocis.peek().filter((voci) => voci.id !== id));
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  /** shows the declension or conjugation of a saved word; resolves once they are loaded */
  async function showForms(voci) {
    const word = voci.original;
    if (!formsByWord.has(word)) {
      formsByWord.set(word, createFormsModel(dictionary, LANG, { word, lemma: word }));
    }
    const forms = formsByWord.get(word);
    shownForms.update({ voci, forms });
    await forms.show();
  }

  function closeForms() {
    shownForms.update(null);
  }

  function clear() {
    shownForms.update(null);
    formsByWord = new Map();
    vocis.update([]);
    error.update(null);
    original.update("");
    translation.update("");
  }

  return {
    vocis,
    error,
    original,
    translation,
    shownForms,
    canAdd,
    contains,
    load,
    add,
    addWord,
    remove,
    showForms,
    closeForms,
    clear,
  };
}
