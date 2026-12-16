import { State } from "../laf/index.js";
import { grammarLine } from "./dictionary.js";

/**
 * @typedef {import("../services/cefrListService.js").CefrLevel} CefrLevel
 * @typedef {import("../services/cefrListService.js").CefrWord} CefrWord
 */

/** the source, which its license asks to cite wherever the lists are shown */
export const SOURCE =
  "The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies. " +
  "Translated with Wiktionary data.";

/** "big, large" */
export const translationsText = (word) => word.translations.map((t) => t.text).join(", ");

/** the part of speech and grammar of a word, like a saved word: ["noun", "talon, taloa, taloja", "Kotus 1"] */
export const grammarOf = (word) => grammarLine(word);

/** whether a word's Finnish original or one of its translations contains the query; case is ignored */
const matches = (word, query) =>
  word.original.toLowerCase().includes(query) || word.translations.some((t) => t.text.toLowerCase().includes(query));

/**
 * Presentation model of the word lists page: a read-only preview of the shared CEFR word lists, one level at a
 * time, with a filter.
 * @param {{getLevels: () => Promise<CefrLevel[]>, getWords: (level: string) => Promise<CefrWord[]>}} service
 */
export function createCefrListModel(service) {
  const levels = new State([]);
  /** the level shown, null until the levels are loaded */
  const level = new State(null);
  const words = new State([]);
  const query = new State("");
  const loading = new State(false);
  const error = new State(null);
  /** the lists already loaded, by level; they never change while the app runs */
  const cache = new Map();

  const normalizedQuery = () => query.subscribe().trim().toLowerCase();

  /** the words of the level that match the filter, in the list's order */
  const visible = () => {
    const q = normalizedQuery();
    return q ? words.subscribe().filter((word) => matches(word, q)) : words.subscribe();
  };

  /** "1029 words", or "12 of 1029 words" while filtering */
  const countLabel = () => {
    const total = words.subscribe().length;
    const unit = total === 1 ? "word" : "words";
    return normalizedQuery() ? `${visible().length} of ${total} ${unit}` : `${total} ${unit}`;
  };

  /** why no word is shown, or null if some are */
  const emptyMessage = () => {
    if (loading.subscribe() || error.subscribe() || visible().length > 0) return null;
    if (normalizedQuery()) return `No word matches “${query.subscribe().trim()}”.`;
    return level.subscribe() ? "This list is empty." : "No word lists yet.";
  };

  const isSelected = (name) => level.subscribe() === name;

  /** Shows the list of a level, loaded once. A slower answer for an earlier choice is ignored. */
  async function select(name) {
    level.update(name);
    error.update(null);
    if (cache.has(name)) {
      words.update(cache.get(name));
      loading.update(false); // an earlier choice may still be loading
      return;
    }
    words.update([]);
    loading.update(true);
    try {
      const list = await service.getWords(name);
      cache.set(name, list);
      if (level.peek() === name) words.update(list);
    } catch (e) {
      if (level.peek() === name) error.update(e.message);
    } finally {
      if (level.peek() === name) loading.update(false);
    }
  }

  /** Loads the levels and shows the first one, or keeps the level already shown. */
  async function load() {
    try {
      levels.update(await service.getLevels());
      error.update(null);
    } catch (e) {
      error.update(e.message);
      return;
    }
    const shown = level.peek();
    const next = levels.peek().some((l) => l.level === shown) ? shown : (levels.peek()[0]?.level ?? null);
    if (next) await select(next);
  }

  function clear() {
    levels.update([]);
    level.update(null);
    words.update([]);
    query.update("");
    loading.update(false);
    error.update(null);
    cache.clear();
  }

  return {
    levels,
    level,
    query,
    loading,
    error,
    visible,
    countLabel,
    emptyMessage,
    isSelected,
    translationsText,
    grammarOf,
    select,
    load,
    clear,
  };
}
