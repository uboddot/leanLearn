import { State } from "../laf/index.js";

/**
 * Edits the text of one saved word at a time. Shared by the word list and the practice page.
 * @param {{updateVoci: (id: string, voci: {original: string, translation: string}) => Promise<object>}} service
 * @param {(updated: object) => void} onSaved puts the saved word into the owner's lists
 */
export function createWordEditor(service, onSaved) {
  const editing = new State(null); // the word being edited, or null
  const original = new State("");
  const translation = new State("");
  const busy = new State(false);
  const error = new State(null);

  const canSave = () =>
    !busy.subscribe() && original.subscribe().trim() !== "" && translation.subscribe().trim() !== "";

  /** @param {{id: string, original: string, translation: string}} voci */
  function open(voci) {
    original.update(voci.original);
    translation.update(voci.translation);
    error.update(null);
    editing.update(voci);
  }

  function close() {
    editing.update(null);
    error.update(null);
  }

  /** Saves and closes. An unchanged word closes without a request; on failure it stays open. */
  async function save() {
    const voci = editing.peek();
    if (!voci || !canSave()) return;
    const text = { original: original.peek().trim(), translation: translation.peek().trim() };
    if (text.original === voci.original && text.translation === voci.translation) {
      close();
      return;
    }
    busy.update(true);
    try {
      onSaved(await service.updateVoci(voci.id, text));
      close();
    } catch (e) {
      error.update(e.message);
    } finally {
      busy.update(false);
    }
  }

  return { editing, original, translation, busy, error, canSave, open, close, save };
}
