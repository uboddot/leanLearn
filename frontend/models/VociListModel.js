import { State } from "../laf/index.js";
import { createSavedWordForms } from "./FormsModel.js";
import { createLevelTimelineModel } from "./LevelTimelineModel.js";
import {
  firstTranslation,
  grammarLine,
  mainTranslation,
  moreLabel,
  otherTranslations,
  translationTexts,
} from "./dictionary.js";
import { LEVELS } from "./PracticeModel.js";
import { createWordEditor } from "./WordEditModel.js";

/** how the word list is grouped; "letter" is the default, like a dictionary */
export const SORTS = [
  { sort: "letter", label: "A–Z" },
  { sort: "added", label: "Added" },
  { sort: "level", label: "Level" },
];

/**
 * @typedef {{
 *   id: string, original: string, pos: string | null, translations: {text: string}[], level: number,
 *   createdAt: string,
 * }} Voci
 * @typedef {{key: string, label: string, vocis: Voci[]}} Group
 */

/** compares like a Finnish dictionary: Å, Ä and Ö after Z, case and accents only break ties */
const collate = (a, b) => a.localeCompare(b, "fi");
const byWord = (a, b) =>
  collate(a.original, b.original) || collate(mainTranslation(a), mainTranslation(b));

/** "Äiti" -> "Ä"; words that do not start with a letter go under "#" */
function letterOf(word) {
  const first = [...word.trim()][0] ?? "";
  return /\p{L}/u.test(first) ? first.toLocaleUpperCase("fi") : "#";
}

/**
 * Groups by first letter in Finnish order, "#" last; words A–Z inside a group.
 * @param {Voci[]} vocis
 * @returns {Group[]}
 */
export function groupByLetter(vocis) {
  const byLetter = new Map();
  for (const voci of [...vocis].sort(byWord)) {
    const letter = letterOf(voci.original);
    if (!byLetter.has(letter)) byLetter.set(letter, []);
    byLetter.get(letter).push(voci);
  }
  return [...byLetter.keys()]
    .sort((a, b) => (a === "#") - (b === "#") || collate(a, b))
    .map((letter) => ({ key: letter, label: letter, vocis: byLetter.get(letter) }));
}

/** local midnight `days` days after the day of `date`; day arithmetic, so DST changes don't matter */
const midnight = (date, days = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/**
 * The start of each named period, newest first. A word goes into the first one it was added after.
 * Weeks start on Monday.
 * @param {Date} now
 */
function periods(now) {
  const today = midnight(now);
  const sinceMonday = (today.getDay() + 6) % 7;
  const thisWeek = midnight(today, -sinceMonday);
  return [
    { key: "today", label: "Today", start: today },
    { key: "yesterday", label: "Yesterday", start: midnight(today, -1) },
    { key: "this-week", label: "This week", start: thisWeek },
    { key: "last-week", label: "Last week", start: midnight(thisWeek, -7) },
    { key: "this-month", label: "This month", start: new Date(now.getFullYear(), now.getMonth(), 1) },
    { key: "this-year", label: "This year", start: new Date(now.getFullYear(), 0, 1) },
  ];
}

/**
 * Groups by when a word was added: Today, Yesterday, This week, Last week, This month, This year,
 * then one group per earlier year. Newest first, also inside a group.
 * @param {Voci[]} vocis
 * @param {Date} now
 * @returns {Group[]}
 */
export function groupByAdded(vocis, now = new Date()) {
  const named = periods(now);
  const groups = new Map();
  const newestFirst = [...vocis].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt) || byWord(a, b),
  );
  for (const voci of newestFirst) {
    const added = new Date(voci.createdAt);
    const period = named.find(({ start }) => added >= start);
    const key = period?.key ?? `year-${added.getFullYear()}`;
    if (!groups.has(key)) {
      groups.set(key, { key, label: period?.label ?? String(added.getFullYear()), vocis: [] });
    }
    groups.get(key).vocis.push(voci);
  }
  return [...groups.values()]; // already in order, the words are newest first
}

/**
 * Groups by level, 1 (unknown) first; words A–Z inside a group.
 * @param {Voci[]} vocis
 * @returns {Group[]}
 */
export function groupByLevel(vocis) {
  const sorted = [...vocis].sort(byWord);
  return LEVELS.map(({ level, label }) => ({
    key: `level-${level}`,
    label: `Level ${level} · ${label}`,
    vocis: sorted.filter((voci) => voci.level === level),
  })).filter((group) => group.vocis.length > 0);
}

/**
 * The words whose word or one of whose translations contains the query, ignoring case; all words for a
 * blank query.
 * @param {Voci[]} vocis
 * @param {string} query
 */
export function search(vocis, query) {
  const q = query.trim().toLocaleLowerCase("fi");
  if (q === "") return vocis;
  return vocis.filter((voci) =>
    [voci.original, ...translationTexts(voci)].join("\n").toLocaleLowerCase("fi").includes(q),
  );
}

const GROUPINGS = { letter: groupByLetter, added: groupByAdded, level: groupByLevel };

/** @typedef {import("./WordEditModel.js").VociText} VociText */

/**
 * Presentation model of the word list: the words grouped by letter, date added or level, a search,
 * adding, editing and deleting words, and the other translations of a word shown on request.
 * @param {{
 *   getVocis: () => Promise<object[]>,
 *   createVoci: (voci: VociText) => Promise<object>,
 *   updateVoci: (id: string, voci: VociText) => Promise<object>,
 *   deleteVoci: (id: string) => Promise<void>,
 *   getLevelChanges?: () => Promise<object[]>,
 * }} service
 * @param {{
 *   forms: (lang: string, word: string) => Promise<object[]>,
 *   lookup?: (lang: string, word: string) => Promise<object[]>,
 * }} [dictionary] for the forms of a word and for filling a word from the dictionary
 * @param {() => Date} [now] the current time, for the "added" groups
 */
export function createVociListModel(service, dictionary, now = () => new Date()) {
  const vocis = new State([]);
  const error = new State(null);
  const sort = new State(SORTS[0].sort);
  const query = new State("");
  const expanded = new State(new Set()); // ids of the words whose other translations are shown
  const forms = createSavedWordForms(dictionary);
  const timeline = createLevelTimelineModel(service, now);
  const edit = createWordEditor(
    service,
    (updated) => vocis.update(vocis.peek().map((voci) => (voci.id === updated.id ? updated : voci))),
    (created) => {
      vocis.update([...vocis.peek(), created]);
      timeline.refresh();
    },
    dictionary,
  );

  const count = () => vocis.subscribe().length;
  const matches = () => search(vocis.subscribe(), query.subscribe());
  /** @returns {Group[]} the matching words in groups of the selected sort, without empty groups */
  const groups = () => GROUPINGS[sort.subscribe()](matches(), now());
  /** "No words yet" or "No words match", or null while there are words to show */
  const emptyMessage = () => {
    if (count() === 0) return "No words yet. Add one or look one up.";
    return matches().length === 0 ? "No words match your search." : null;
  };

  async function load() {
    try {
      vocis.update(await service.getVocis());
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  /**
   * Saves a word and appends it to the list. Throws if the service fails.
   * @param {{original: string, pos?: string | null, translations: {text: string}[]}} voci
   */
  async function addWord(voci) {
    const created = await service.createVoci(voci);
    vocis.update([...vocis.peek(), created]);
    timeline.refresh();
    return created;
  }

  /** @returns {boolean} whether the list has this word with this part of speech; null and missing are alike */
  const contains = (original, pos) =>
    vocis
      .subscribe()
      .some((voci) => voci.original === original && (voci.pos ?? null) === (pos ?? null));

  /** whether the other translations of the word are shown */
  const isExpanded = (id) => expanded.subscribe().has(id);

  /** shows or hides the other translations of a word */
  function toggleTranslations(id) {
    const ids = new Set(expanded.peek());
    if (!ids.delete(id)) ids.add(id);
    expanded.update(ids);
  }

  async function remove(id) {
    try {
      await service.deleteVoci(id);
      vocis.update(vocis.peek().filter((voci) => voci.id !== id));
      error.update(null);
      timeline.refresh(); // its history went with it
    } catch (e) {
      error.update(e.message);
    }
  }

  function clear() {
    forms.clear();
    edit.close();
    timeline.clear();
    vocis.update([]);
    error.update(null);
    query.update("");
    expanded.update(new Set());
    sort.update(SORTS[0].sort);
  }

  return {
    vocis,
    error,
    sort,
    query,
    sorts: SORTS,
    count,
    groups,
    emptyMessage,
    isSort: (s) => sort.subscribe() === s,
    selectSort: (s) => sort.update(s),
    /** {voci, forms, translation} of the shown forms, or null */
    shownForms: () => {
      const shown = forms.shown.subscribe();
      return shown && { ...shown, translation: mainTranslation(shown.voci) };
    },
    contains,
    mainTranslation,
    firstTranslation, // the main translation with its note and labels, see dictionary.js
    /** the headline's grammar, e.g. ["noun", "talon, taloa, taloja", "Kotus 1"] */
    grammarLine: (voci) => grammarLine(voci),
    otherTranslations,
    hasMoreTranslations: (voci) => otherTranslations(voci).length > 0,
    moreLabel: (voci) => moreLabel(voci, isExpanded(voci.id)),
    isExpanded,
    toggleTranslations,
    load,
    addWord,
    openAdd: edit.openNew,
    remove,
    showForms: forms.show,
    closeForms: forms.close,
    edit, // the word editor, see WordEditModel.js
    timeline, // words per level over time, see LevelTimelineModel.js; load it on the word list page
    clear,
  };
}
