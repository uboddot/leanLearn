import { State } from "../laf/index.js";

/** as many as the backend accepts */
export const MAX_EXAMPLES = 20;

const same = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);

/**
 * Edits the text and example sentences of one saved word at a time. Shared by the word list and the
 * practice page.
 * @param {{
 *   updateVoci: (id: string, voci: {original: string, translation: string, examples: string[]}) => Promise<object>,
 * }} service
 * @param {(updated: object) => void} onSaved puts the saved word into the owner's lists
 */
export function createWordEditor(service, onSaved) {
  const editing = new State(null); // the word being edited, or null
  const original = new State("");
  const translation = new State("");
  // one State per sentence, so typing in one does not re-render the list of inputs
  const examples = new State([]);
  const busy = new State(false);
  const error = new State(null);

  const canSave = () =>
    !busy.subscribe() && original.subscribe().trim() !== "" && translation.subscribe().trim() !== "";
  const canAddExample = () => examples.subscribe().length < MAX_EXAMPLES;

  /** @param {{id: string, original: string, translation: string, examples?: string[]}} voci */
  function open(voci) {
    original.update(voci.original);
    translation.update(voci.translation);
    examples.update((voci.examples ?? []).map((sentence) => new State(sentence)));
    error.update(null);
    editing.update(voci);
  }

  function close() {
    editing.update(null);
    error.update(null);
  }

  function addExample() {
    if (canAddExample()) examples.update([...examples.peek(), new State("")]);
  }

  /** @param {State} example one of `examples` */
  function removeExample(example) {
    examples.update(examples.peek().filter((e) => e !== example));
  }

  /** Saves and closes. Blank sentences are dropped. An unchanged word closes without a request. */
  async function save() {
    const voci = editing.peek();
    if (!voci || !canSave()) return;
    const text = {
      original: original.peek().trim(),
      translation: translation.peek().trim(),
      examples: examples
        .peek()
        .map((e) => e.peek().trim())
        .filter((sentence) => sentence !== ""),
    };
    if (
      text.original === voci.original &&
      text.translation === voci.translation &&
      same(text.examples, voci.examples ?? [])
    ) {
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

  return {
    editing,
    original,
    translation,
    examples,
    busy,
    error,
    canSave,
    canAddExample,
    open,
    close,
    addExample,
    removeExample,
    save,
  };
}
