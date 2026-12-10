import { State } from "../laf/index.js";

/** as many as the backend accepts */
export const MAX_EXAMPLES = 20;

/** what `editing` holds while a new word is added */
const NEW_WORD = Object.freeze({ original: "", translation: "", examples: [] });

const same = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);

/**
 * Edits the text and example sentences of one saved word at a time, or adds a new word. Shared by
 * the word list and the practice page.
 * @param {{
 *   updateVoci: (id: string, voci: {original: string, translation: string, examples: string[]}) => Promise<object>,
 *   createVoci?: (voci: {original: string, translation: string, examples: string[]}) => Promise<object>,
 * }} service
 * @param {(updated: object) => void} onSaved puts the saved word into the owner's lists
 * @param {(created: object) => void} [onCreated] puts a word added with openNew() into the owner's lists
 */
export function createWordEditor(service, onSaved, onCreated = () => {}) {
  const editing = new State(null); // the word being edited, NEW_WORD while adding one, or null
  const original = new State("");
  const translation = new State("");
  // one State per sentence, so typing in one does not re-render the list of inputs
  const examples = new State([]);
  const busy = new State(false);
  const error = new State(null);

  const canSave = () =>
    !busy.subscribe() && original.subscribe().trim() !== "" && translation.subscribe().trim() !== "";
  const canAddExample = () => examples.subscribe().length < MAX_EXAMPLES;
  /** whether the editor adds a new word instead of changing a saved one */
  const isNew = () => editing.subscribe() === NEW_WORD;

  /** @param {{id: string, original: string, translation: string, examples?: string[]}} voci */
  function open(voci) {
    original.update(voci.original);
    translation.update(voci.translation);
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

  function addExample() {
    if (canAddExample()) examples.update([...examples.peek(), new State("")]);
  }

  /** @param {State} example one of `examples` */
  function removeExample(example) {
    examples.update(examples.peek().filter((e) => e !== example));
  }

  /**
   * Saves (or adds the new word) and closes. Blank sentences are dropped. An unchanged saved word
   * closes without a request.
   */
  async function save() {
    const voci = editing.peek();
    if (!voci || !canSave()) return;
    const adding = voci === NEW_WORD;
    const text = {
      original: original.peek().trim(),
      translation: translation.peek().trim(),
      examples: examples
        .peek()
        .map((e) => e.peek().trim())
        .filter((sentence) => sentence !== ""),
    };
    if (
      !adding &&
      text.original === voci.original &&
      text.translation === voci.translation &&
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
    translation,
    examples,
    busy,
    error,
    canSave,
    canAddExample,
    isNew,
    open,
    openNew,
    close,
    addExample,
    removeExample,
    save,
  };
}
