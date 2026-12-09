import { State } from "../laf/index.js";

/**
 * Presentation model of the word list.
 * @param {{ getVocis: () => Promise<object[]> }} service
 */
export function createVociListModel(service) {
  const vocis = new State([]);
  const error = new State(null);

  async function load() {
    try {
      vocis.update(await service.getVocis());
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  return { vocis, error, load };
}
