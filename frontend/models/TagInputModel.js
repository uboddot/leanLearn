import { State } from "../laf/index.js";

/** as many and as long as the backend accepts, see Tags.java */
export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 30;
/** how many suggestions show under the input */
export const MAX_SUGGESTIONS = 8;

/**
 * A tag as it is stored: trimmed, inner whitespace collapsed to one space, lowercase in the Finnish locale.
 * "  Street   FOOD " -> "street food".
 * @param {string} text
 */
export const normaliseTag = (text) => text.replace(/\s+/gu, " ").trim().toLocaleLowerCase("fi");

/** whether a normalised tag keeps the rules: 1 to MAX_TAG_LENGTH characters and no comma */
export const isValidTag = (tag) => {
  const length = [...tag].length; // characters, as the database counts them
  return length >= 1 && length <= MAX_TAG_LENGTH && !tag.includes(",");
};

/** compares tags like the word list compares words: Å, Ä and Ö after Z */
const collate = (a, b) => a.localeCompare(b, "fi");

/**
 * Every tag of some items, sorted.
 * @param {{tags?: string[]}[]} items words or phrases
 * @returns {string[]}
 */
export const tagsOf = (items) => [...new Set(items.flatMap((item) => item.tags ?? []))].sort(collate);

/**
 * Whether an item has every one of the tags; any item has none of them.
 * @param {{tags?: string[]}} item
 * @param {Iterable<string>} tags
 */
export const hasAllTags = (item, tags) => [...tags].every((tag) => (item.tags ?? []).includes(tag));

/**
 * The tags of a word or phrase being edited: chips that can be removed, an input whose text becomes a tag on
 * Enter or a comma, and suggestions from the user's known tags that start with the typed text. Tags are
 * normalised and none is added twice; an item has at most MAX_TAGS. Shared by the word and phrase editors.
 * @param {() => Promise<{name: string}[]>} [getTags] the user's known tags, see tagService.js; without it
 *   there are no suggestions
 */
export function createTagInputModel(getTags) {
  const tags = new State([]); // the chosen tags, normalised, in the order they were added
  const draft = new State(""); // the text in the input
  const known = new State([]); // the names of the user's tags, for the suggestions
  const active = new State(-1); // the highlighted suggestion, -1 for none
  const error = new State(null);
  let loaded = false;

  const isFull = () => tags.subscribe().length >= MAX_TAGS;
  /** whether the tag is chosen already */
  const has = (tag) => tags.subscribe().includes(tag);

  /** the known tags that start with the typed text and are not chosen yet; none for an empty input */
  const suggestions = () => {
    const prefix = normaliseTag(draft.subscribe());
    if (prefix === "" || isFull()) return [];
    return known
      .subscribe()
      .filter((tag) => tag.startsWith(prefix) && tag !== prefix && !has(tag))
      .slice(0, MAX_SUGGESTIONS);
  };
  /** whether a suggestion is highlighted, for the arrow keys */
  const isActive = (i) => active.subscribe() === i;

  /** Loads the known tags; without them there are just no suggestions. */
  async function loadKnown() {
    if (!getTags) return;
    try {
      known.update((await getTags()).map((tag) => tag.name));
      loaded = true;
    } catch {
      // suggestions are a help; the tags can still be typed
    }
  }

  /** loads the known tags the first time an editor opens; reloads come after a save */
  function loadKnownOnce() {
    if (!loaded) loadKnown();
  }

  /**
   * Fills the input with an item's tags, e.g. when its editor opens.
   * @param {string[]} [list]
   */
  function set(list = []) {
    tags.update([...list]);
    draft.update("");
    active.update(-1);
    error.update(null);
  }

  /**
   * Adds one tag. Normalised; a blank one is ignored and a chosen one not added twice.
   * @returns {boolean} whether the text is used up: added, chosen already or blank
   */
  function addTag(text) {
    const tag = normaliseTag(text);
    if (tag === "" || tags.peek().includes(tag)) return true;
    if (!isValidTag(tag)) {
      error.update(`A tag has at most ${MAX_TAG_LENGTH} characters.`);
      return false;
    }
    if (tags.peek().length >= MAX_TAGS) {
      error.update(`At most ${MAX_TAGS} tags.`);
      return false;
    }
    tags.update([...tags.peek(), tag]);
    error.update(null);
    return true;
  }

  /**
   * Turns the typed text, or the highlighted suggestion, into tags; a comma separates several. What could
   * not be added stays in the input with the error.
   */
  function add() {
    const suggested = suggestions()[active.peek()];
    const parts = suggested ? [suggested] : draft.peek().split(",");
    const rest = parts.filter((part) => !addTag(part));
    draft.update(rest.join(", "));
    active.update(-1);
  }

  /**
   * The input changed: a comma adds the text before it, the rest stays to type on. Text that could not be
   * added stays without its comma, with the error.
   */
  function input(text) {
    active.update(-1);
    error.update(null);
    const parts = text.split(",");
    const last = parts.pop();
    const failed = parts.filter((part) => !addTag(part)).join(",");
    const rest = last.trimStart();
    if (failed === "") draft.update(rest);
    else draft.update(rest === "" ? failed : `${failed},${rest}`);
  }

  /** @param {string} tag a suggestion; it is added and the input emptied */
  function pick(tag) {
    addTag(tag);
    draft.update("");
    active.update(-1);
  }

  /** @param {string} tag one of `tags` */
  function remove(tag) {
    tags.update(tags.peek().filter((t) => t !== tag));
    error.update(null);
  }

  /** removes the last tag, e.g. on Backspace in an empty input */
  function removeLast() {
    const list = tags.peek();
    if (list.length > 0) remove(list.at(-1));
  }

  /**
   * Moves the highlight through the suggestions, -1 up and +1 down; past either end nothing is highlighted.
   * @param {-1 | 1} by
   */
  function moveActive(by) {
    const count = suggestions().length;
    if (count === 0) return;
    const next = active.peek() + by;
    active.update(next < -1 ? count - 1 : next >= count ? -1 : next);
  }

  /** the tags to save: the chosen ones and what is still typed, if it makes a valid tag */
  function value() {
    const typed = draft.peek().split(",").map(normaliseTag);
    const extra = typed.filter((tag) => isValidTag(tag) && !tags.peek().includes(tag));
    return [...tags.peek(), ...new Set(extra)].slice(0, MAX_TAGS);
  }

  return {
    tags,
    draft,
    known,
    active,
    error,
    isFull,
    suggestions,
    isActive,
    loadKnown,
    loadKnownOnce,
    set,
    add,
    input,
    pick,
    remove,
    removeLast,
    moveActive,
    value,
  };
}
