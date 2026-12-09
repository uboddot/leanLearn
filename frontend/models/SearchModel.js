import { State } from "../laf/index.js";
import { createFormsModel } from "./FormsModel.js";

const LANG = "fi"; // Finnish -> English for now
const MAX_TRANSLATION = 255; // column size of voci.translation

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
 * Presentation model of the word search and its result page.
 * @param {{
 *   lookup: (lang: string, word: string) => Promise<object[]>,
 *   forms: (lang: string, word: string) => Promise<object[]>,
 * }} service
 * @param {{
 *   addWord: (voci: {original: string, translation: string}) => Promise<object>,
 *   contains: (original: string, translation: string) => boolean,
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

  const isAdded = (entry, gloss) => vocabulary.contains(entry.lemma, translationOf(gloss));

  async function add(entry, gloss) {
    if (adding.peek() || isAdded(entry, gloss)) return;
    adding.update(true);
    try {
      await vocabulary.addWord({ original: entry.lemma, translation: translationOf(gloss) });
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
    search,
    close,
    add,
    clear,
  };
}
