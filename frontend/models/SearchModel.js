import { State } from "../laf/index.js";
import { createFormsModel, LANG } from "./FormsModel.js";

const MAX_TRANSLATION = 255; // column size of voci_translation.text
const MAX_TRANSLATIONS = 20; // as many as the backend accepts
const MAX_POS = 20; // column size of voci.pos

/**
 * Shortens a dictionary meaning to a vocabulary translation:
 * "house (building meant to serve as a human abode)" -> "house",
 * "to go [with illative] (move away)" -> "to go".
 * @param {string} gloss
 */
export function translationOf(gloss) {
  const short =
    gloss
      .replace(/\s*\[[^\]]*\]/g, "") // usage notes
      .replace(/\s*\([^()]*\)\s*$/, "") // trailing explanation
      .trim() || gloss.trim();
  return short.slice(0, MAX_TRANSLATION);
}

/**
 * The word to save for a dictionary entry: the lemma with its part of speech and all its meanings as
 * translations, shortened, in the dictionary's order and without repeats.
 * @param {{lemma: string, pos: string, glosses: string[]}} entry
 */
export function vociOf(entry) {
  const texts = [...new Set(entry.glosses.map(translationOf))].filter((text) => text !== "");
  return {
    original: entry.lemma,
    pos: entry.pos ? entry.pos.slice(0, MAX_POS) : null,
    translations: texts.slice(0, MAX_TRANSLATIONS).map((text) => ({ text })),
  };
}

/**
 * Presentation model of the word search and its result page. Each result is one part of speech of a
 * word; adding it saves all its meanings as one word.
 * @param {{
 *   lookup: (lang: string, word: string) => Promise<object[]>,
 *   forms: (lang: string, word: string) => Promise<object[]>,
 * }} service
 * @param {{
 *   addWord: (voci: {original: string, pos: string | null, translations: {text: string}[]}) => Promise<object>,
 *   contains: (original: string, pos: string | null) => boolean,
 * }} vocabulary the word list that results are added to
 */
export function createSearchModel(service, vocabulary) {
  const query = new State(""); // search bar input
  const term = new State(""); // the word the results belong to
  const results = new State([]);
  const open = new State(false); // whether the result page is shown
  const loading = new State(false);
  const adding = new State(false);
  const error = new State(null);
  let latest = 0; // only the newest search may write its results
  let inflections = new Map(); // forms models of the current results, by lemma and part of speech

  const canSearch = () => query.subscribe().trim() !== "";
  const noResults = () =>
    !loading.subscribe() && !error.subscribe() && results.subscribe().length === 0;

  async function search() {
    const word = query.peek().trim();
    if (word === "") return;
    const request = ++latest;
    term.update(word);
    inflections = new Map();
    open.update(true);
    loading.update(true);
    error.update(null);
    results.update([]);
    try {
      const found = await service.lookup(LANG, word);
      if (request === latest) results.update(found);
    } catch (e) {
      if (request === latest) error.update(e.message);
    } finally {
      if (request === latest) loading.update(false);
    }
  }

  function close() {
    open.update(false);
  }

  /** "illative singular of talo", or null if the word is the lemma itself */
  const formOf = (entry) =>
    entry.forms.length === 0 ? null : `${entry.forms.join(" / ")} of ${entry.lemma}`;

  const sourceUrl = (entry) =>
    `https://en.wiktionary.org/wiki/${encodeURIComponent(entry.lemma)}#Finnish`;

  /** the forms model of a result, the same one each time so it keeps its state */
  function inflection(entry) {
    const key = `${entry.lemma}|${entry.pos}`;
    if (!inflections.has(key)) inflections.set(key, createFormsModel(service, LANG, entry));
    return inflections.get(key);
  }

  /** whether the word list has this lemma with this part of speech */
  const isAdded = (entry) => {
    const { original, pos } = vociOf(entry);
    return vocabulary.contains(original, pos);
  };

  /** "Add as noun", or "Add" for an entry without a part of speech */
  const addLabel = (entry) => (entry.pos ? `Add as ${entry.pos}` : "Add");

  /** Saves the entry with all its meanings, once; an entry without meanings cannot be saved. */
  async function add(entry) {
    const voci = vociOf(entry);
    if (adding.peek() || voci.translations.length === 0 || isAdded(entry)) return;
    adding.update(true);
    try {
      await vocabulary.addWord(voci);
      error.update(null);
    } catch (e) {
      error.update(e.message);
    } finally {
      adding.update(false);
    }
  }

  function clear() {
    latest++;
    inflections = new Map();
    query.update("");
    term.update("");
    results.update([]);
    open.update(false);
    loading.update(false);
    adding.update(false);
    error.update(null);
  }

  return {
    query,
    term,
    results,
    open,
    loading,
    adding,
    error,
    canSearch,
    noResults,
    formOf,
    sourceUrl,
    inflection,
    isAdded,
    addLabel,
    search,
    close,
    add,
    clear,
  };
}
