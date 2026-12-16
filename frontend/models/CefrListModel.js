import { State } from "../laf/index.js";
import { firstTranslation, headwordsOf, moreLabel, otherTranslations } from "./dictionary.js";
import { groupByLetter, withHeadwords } from "./VociListModel.js";

/**
 * @typedef {import("../services/cefrListService.js").CefrLevel} CefrLevel
 * @typedef {import("../services/cefrListService.js").CefrWord} CefrWord
 * @typedef {import("../services/cefrListService.js").CefrImport} CefrImport
 * @typedef {{original: string, pos: string | null}} MyWord a word the user has, see vociService.js
 */

/** the source, which its license asks to cite wherever the lists are shown */
export const SOURCE =
  "The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies. " +
  "Translated with Wiktionary data.";

/** the most words one import may add, as the backend allows */
export const MAX_BATCH = 200;
/** how the list is grouped: in the list's order, the default, or by first letter like the user's words */
export const SORTS = [
  { sort: "list", label: "List order" },
  { sort: "letter", label: "A–Z" },
];

/** how many words of the list's order go into one group */
export const LIST_GROUP_SIZE = 100;

/** how many words an import adds unless the user asks for another number */
export const DEFAULT_BATCH = 20;

/** whether a word's Finnish original or one of its translations contains the query; case is ignored */
const matches = (word, query) =>
  word.original.toLowerCase().includes(query) || word.translations.some((t) => t.text.toLowerCase().includes(query));

/** how originals are compared with the user's words: trimmed, case ignored, as the backend does */
const key = (original) => original.trim().toLocaleLowerCase("fi");

/** the parts of speech the user has of each original, keyed by {@link key} */
function indexOf(vocis) {
  const index = new Map();
  for (const voci of vocis) {
    const k = key(voci.original);
    index.set(k, [...(index.get(k) ?? []), voci.pos ?? null]);
  }
  return index;
}

/** "Added 20 words, updated 3 you already had." */
function resultMessage({ added, updated }, level) {
  if (added === 0 && updated === 0) return `All words of ${level} are already in your words.`;
  const addedPart = added === 0 ? "No new words" : `Added ${added} ${added === 1 ? "word" : "words"}`;
  return updated === 0 ? `${addedPart}.` : `${addedPart}, updated ${updated} you already had.`;
}

/**
 * Presentation model of the word lists page: the shared CEFR word lists, one level at a time, shown like the
 * user's words: grouped in the list's order or by letter, words with the same original under one headword, with
 * a filter. The words the user already has are marked, and the next batch of the others can be added to their
 * words.
 * @param {{
 *   getLevels: () => Promise<CefrLevel[]>,
 *   getWords: (level: string) => Promise<CefrWord[]>,
 *   importWords: (level: string, count: number) => Promise<CefrImport>,
 * }} service
 * @param {{vocis: State<MyWord[]>, load: () => Promise<void>}} myWords the user's words, see VociListModel.js
 */
export function createCefrListModel(service, myWords) {
  const levels = new State([]);
  /** the level shown, null until the levels are loaded */
  const level = new State(null);
  const words = new State([]);
  const query = new State("");
  const loading = new State(false);
  const error = new State(null);
  const sort = new State(SORTS[0].sort);
  /** ids of the words whose other translations are shown */
  const expanded = new State(new Set());
  /** how many words the next import adds */
  const batchSize = new State(DEFAULT_BATCH);
  const importing = new State(false);
  /** what the last import did, as a sentence, or null */
  const importResult = new State(null);
  /** the lists already loaded, by level; they never change while the app runs */
  const cache = new Map();
  /** the index of the user's words, built again only when they change */
  let indexed = { vocis: null, index: new Map() };

  const normalizedQuery = () => query.subscribe().trim().toLowerCase();

  /**
   * Whether the user already has a list word: the same original, case ignored, and the same part of speech; a
   * word of theirs without one matches any.
   */
  const isOwned = (word) => {
    const vocis = myWords.vocis.subscribe();
    if (indexed.vocis !== vocis) indexed = { vocis, index: indexOf(vocis) };
    const poses = indexed.index.get(key(word.original)) ?? [];
    return poses.some((pos) => pos === null || word.pos == null || pos === word.pos);
  };

  /** how many words of the level the user does not have yet */
  const newCount = () => words.subscribe().filter((word) => !isOwned(word)).length;

  /** "1004 of 1029 not in your words yet" */
  const newLabel = () => {
    const total = words.subscribe().length;
    const fresh = newCount();
    if (fresh === 0) return "All of them are in your words.";
    return `${fresh} of ${total} not in your words yet`;
  };

  /** the largest batch the next import can add: at least 1 */
  const maxBatch = () => Math.max(1, Math.min(MAX_BATCH, newCount()));

  /** a batch size between 1 and {@link maxBatch}; anything that is not a number becomes the default */
  const clamp = (value) => {
    const number = Math.round(Number(value));
    if (!Number.isFinite(number) || String(value).trim() === "") return Math.min(DEFAULT_BATCH, maxBatch());
    return Math.min(Math.max(number, 1), maxBatch());
  };

  /** the import bar is shown once a level's words are there */
  const showImport = () => !loading.subscribe() && words.subscribe().length > 0;

  const canImport = () => !importing.subscribe() && newCount() > 0;

  /** the words of the level that match the filter, in the list's order */
  const visible = () => {
    const q = normalizedQuery();
    return q ? words.subscribe().filter((word) => matches(word, q)) : words.subscribe();
  };

  /** the shown words in groups of {@link LIST_GROUP_SIZE} by their place in the list: "1–100", "101–200", … */
  function groupByList(shown) {
    const all = words.subscribe();
    const place = new Map(all.map((word, i) => [word.id, i]));
    const groups = new Map();
    for (const word of shown) {
      const start = Math.floor(place.get(word.id) / LIST_GROUP_SIZE) * LIST_GROUP_SIZE;
      if (!groups.has(start)) {
        const label = `${start + 1}–${Math.min(start + LIST_GROUP_SIZE, all.length)}`;
        groups.set(start, { key: `list-${start + 1}`, label, vocis: [] });
      }
      groups.get(start).vocis.push(word);
    }
    return [...groups.values()];
  }

  /**
   * @returns {import("./VociListModel.js").HeadwordGroup[]} the words that match the filter in groups of the
   *   selected sort; words with the same original in a group under one headword
   */
  const groups = () => {
    const shown = visible();
    return (sort.subscribe() === "letter" ? groupByLetter(shown) : groupByList(shown)).map(withHeadwords);
  };

  /** numbered senses, pronunciation and grammar of a headword, like the user's words */
  const headwords = headwordsOf(() => words.subscribe());

  /** whether the user has every sense of a headword */
  const isHeadwordOwned = (headword) => headword.senses.every(isOwned);

  /** whether the other translations of a word are shown */
  const isExpanded = (id) => expanded.subscribe().has(id);

  /** shows or hides the other translations of a word */
  function toggleTranslations(id) {
    const ids = new Set(expanded.peek());
    if (!ids.delete(id)) ids.add(id);
    expanded.update(ids);
  }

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

  /** Sets how many words the next import adds, kept between 1 and {@link maxBatch}. */
  function setBatchSize(value) {
    batchSize.update(clamp(value));
  }

  /** Shows the list of a level, loaded once. A slower answer for an earlier choice is ignored. */
  async function select(name) {
    level.update(name);
    error.update(null);
    importResult.update(null);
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

  /**
   * Adds the next {@link batchSize} words of the level the user does not have yet to their words, then reloads
   * their words so the marks and counts follow. Ignored while an import runs or when there is nothing new.
   */
  async function importBatch() {
    const name = level.peek();
    if (!name || importing.peek() || newCount() === 0) return;
    const count = clamp(batchSize.peek());
    batchSize.update(count);
    importing.update(true);
    importResult.update(null);
    error.update(null);
    try {
      importResult.update(resultMessage(await service.importWords(name, count), name));
      await myWords.load();
    } catch (e) {
      error.update(e.message);
    } finally {
      importing.update(false);
    }
  }

  /** Loads the levels and shows the first one, or keeps the level already shown; loads the user's words too. */
  async function load() {
    const mine = myWords.load(); // to mark the words the user has
    try {
      levels.update(await service.getLevels());
      error.update(null);
    } catch (e) {
      error.update(e.message);
      await mine;
      return;
    }
    const shown = level.peek();
    const next = levels.peek().some((l) => l.level === shown) ? shown : (levels.peek()[0]?.level ?? null);
    if (next) await select(next);
    await mine;
  }

  function clear() {
    levels.update([]);
    level.update(null);
    words.update([]);
    query.update("");
    loading.update(false);
    error.update(null);
    batchSize.update(DEFAULT_BATCH);
    importing.update(false);
    importResult.update(null);
    sort.update(SORTS[0].sort);
    expanded.update(new Set());
    cache.clear();
  }

  return {
    levels,
    level,
    query,
    loading,
    error,
    batchSize,
    importing,
    importResult,
    visible,
    countLabel,
    emptyMessage,
    isSelected,
    isOwned,
    newCount,
    newLabel,
    maxBatch,
    showImport,
    canImport,
    sorts: SORTS,
    isSort: (s) => sort.subscribe() === s,
    selectSort: (s) => sort.update(s),
    groups,
    isHeadwordOwned,
    isNumbered: headwords.isNumbered,
    senseNumber: headwords.senseNumber,
    headwordIpa: headwords.headwordIpa,
    headwordGrammar: headwords.headwordGrammar,
    senseGrammar: headwords.senseGrammar,
    firstTranslation,
    otherTranslations,
    hasMoreTranslations: (word) => otherTranslations(word).length > 0,
    moreLabel: (word) => moreLabel(word, isExpanded(word.id)),
    isExpanded,
    toggleTranslations,
    setBatchSize,
    select,
    importBatch,
    load,
    clear,
  };
}
