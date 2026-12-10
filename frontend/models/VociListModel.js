import { State } from "../laf/index.js";
import { createSavedWordForms } from "./FormsModel.js";
import { createWordEditor } from "./WordEditModel.js";

/**
 * Presentation model of the word list.
 * @param {{
 *   getVocis: () => Promise<object[]>,
 *   createVoci: (voci: {original: string, translation: string}) => Promise<object>,
 *   updateVoci: (id: string, voci: {original: string, translation: string}) => Promise<object>,
 *   deleteVoci: (id: string) => Promise<void>,
 * }} service
 * @param {{forms: (lang: string, word: string) => Promise<object[]>}} [dictionary] for the forms of a word
 */
export function createVociListModel(service, dictionary) {
  const vocis = new State([]);
  const error = new State(null);
  const original = new State("");
  const translation = new State("");
  const forms = createSavedWordForms(dictionary);
  const edit = createWordEditor(service, (updated) =>
    vocis.update(vocis.peek().map((voci) => (voci.id === updated.id ? updated : voci))),
  );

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

  function clear() {
    forms.clear();
    edit.close();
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
    shownForms: () => forms.shown.subscribe(), // {voci, forms} or null
    canAdd,
    contains,
    load,
    add,
    addWord,
    remove,
    showForms: forms.show,
    closeForms: forms.close,
    edit, // the word editor, see WordEditModel.js
    clear,
  };
}
