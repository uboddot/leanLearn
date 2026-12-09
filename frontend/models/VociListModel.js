import { State } from "../laf/index.js";

/**
 * Presentation model of the word list.
 * @param {{
 *   getVocis: () => Promise<object[]>,
 *   createVoci: (voci: {original: string, translation: string}) => Promise<object>,
 *   deleteVoci: (id: string) => Promise<void>,
 * }} service
 */
export function createVociListModel(service) {
  const vocis = new State([]);
  const error = new State(null);
  const original = new State("");
  const translation = new State("");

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

  async function add() {
    if (!canAdd()) return;
    try {
      const created = await service.createVoci({
        original: original.peek().trim(),
        translation: translation.peek().trim(),
      });
      vocis.update([...vocis.peek(), created]);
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
    vocis.update([]);
    error.update(null);
    original.update("");
    translation.update("");
  }

  return { vocis, error, original, translation, canAdd, load, add, remove, clear };
}
