import { State } from "../laf/index.js";
import { createSavedWordForms } from "./FormsModel.js";
import { createLevelTimelineModel } from "./LevelTimelineModel.js";
import {
  firstTranslation,
  grammarLine,
  mainTranslation,
  moreLabel,
  otherTranslations,
  senseNumber,
  sensesOf,
  translationTexts,
} from "./dictionary.js";
import { LEVELS } from "./PracticeModel.js";
import { createExampleDraft } from "./ExampleDraftModel.js";
import { createSplitModel } from "./SplitModel.js";
import { hasAllTags, tagsOf } from "./TagInputModel.js";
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
 * @typedef {{original: string, senses: Voci[]}} Headword the senses of one word in a group, in their order
 * @typedef {{key: string, label: string, headwords: Headword[]}} HeadwordGroup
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

/**
 * Combines the words of a group with the same original into one headword, where its first word is; the
 * senses of a headword are in their order.
 * @param {Group} group
 * @returns {HeadwordGroup}
 */
export function withHeadwords({ key, label, vocis }) {
  const originals = [...new Set(vocis.map((voci) => voci.original))];
  return { key, label, headwords: originals.map((original) => ({ original, senses: sensesOf(vocis, original) })) };
}

/** whether all senses have the same part of speech and grammar, so the headword shows them once */
const shareGrammar = (senses) =>
  senses.every(
    (s) =>
      (s.pos ?? null) === (senses[0].pos ?? null) &&
      JSON.stringify(s.grammar ?? null) === JSON.stringify(senses[0].grammar ?? null),
  );

/** @typedef {import("./WordEditModel.js").VociText} VociText */

/**
 * Presentation model of the word list: the words grouped by letter, date added or level, a search, a tag filter,
 * adding, editing and deleting words, and the other translations of a word shown on request. Words with
 * the same original are numbered senses of one headword; a sense can be split in two and merged back.
 * @param {{
 *   getVocis: () => Promise<object[]>,
 *   createVoci: (voci: VociText) => Promise<object>,
 *   updateVoci: (id: string, voci: VociText) => Promise<object>,
 *   deleteVoci: (id: string) => Promise<void>,
 *   splitVoci?: (id: string, positions: number[]) => Promise<{source: object, created: object}>,
 *   mergeVoci?: (id: string, otherId: string) => Promise<object>,
 *   addExample?: (id: string, sentence: string) => Promise<object>,
 *   getLevelChanges?: () => Promise<object[]>,
 *   getTags?: () => Promise<{name: string}[]>,
 * }} service
 * @param {{
 *   forms: (lang: string, word: string) => Promise<object[]>,
 *   lookup?: (lang: string, word: string) => Promise<object[]>,
 * }} [dictionary] for the forms of a word and for filling a word from the dictionary
 * @param {() => Date} [now] the current time, for the "added" groups
 * @param {import("./WordEditModel.js").ExampleAi} [ai] for example sentences the AI suggests
 */
export function createVociListModel(service, dictionary, now = () => new Date(), ai) {
  const vocis = new State([]);
  const error = new State(null);
  const sort = new State(SORTS[0].sort);
  const query = new State("");
  const selectedTags = new State([]); // the filter: only words with all of these tags are shown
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
    ai,
  );

  const count = () => vocis.subscribe().length;
  /** the words that match the search and have all selected tags */
  const matches = () => {
    const selected = selectedTags.subscribe();
    return search(vocis.subscribe(), query.subscribe()).filter((voci) => hasAllTags(voci, selected));
  };
  /** the tags to filter by: those of the words, and a chosen one that no word has any more, to unselect it */
  const filterTags = () => tagsOf([...vocis.subscribe(), { tags: selectedTags.subscribe() }]);
  const isTagSelected = (tag) => selectedTags.subscribe().includes(tag);
  /** shows only words with this tag too, or no longer filters by it */
  function toggleTag(tag) {
    const selected = selectedTags.peek();
    selectedTags.update(selected.includes(tag) ? selected.filter((t) => t !== tag) : [...selected, tag]);
  }
  /**
   * @returns {HeadwordGroup[]} the matching words in groups of the selected sort, without empty groups;
   *   the senses of a word in a group under one headword
   */
  const groups = () => GROUPINGS[sort.subscribe()](matches(), now()).map(withHeadwords);
  /** all senses of a word, also those in other groups or not matching the search */
  const allSenses = (original) => sensesOf(vocis.subscribe(), original);
  /** "No words yet" or "No words match", or null while there are words to show */
  const emptyMessage = () => {
    if (count() === 0) return "No words yet. Add one or look one up.";
    if (matches().length > 0) return null;
    const tagged = selectedTags.subscribe().length > 0;
    return tagged ? "No words match your search and tags." : "No words match your search.";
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

  /** whether a sense is numbered: its word has more than one */
  const isNumbered = (voci) => allSenses(voci.original).length > 1;
  /** the number of a sense among all senses of its word, the same under every grouping */
  const senseNumberOf = (voci) => senseNumber(vocis.subscribe(), voci);
  /** the pronunciation of a headword, from its first sense that has one; null if none has */
  const headwordIpa = (headword) => allSenses(headword.original).find((s) => s.ipa)?.ipa ?? null;
  /** the grammar line under a headword when all its senses share it, otherwise [] */
  const headwordGrammar = (headword) => {
    const senses = allSenses(headword.original);
    return senses.length > 0 && shareGrammar(senses) ? grammarLine(senses[0]) : [];
  };
  /** the own part of speech and grammar of a sense whose word's senses differ in them, otherwise [] */
  const senseGrammar = (voci) => (shareGrammar(allSenses(voci.original)) ? [] : grammarLine(voci));
  /** whether a sense has translations to move to a new sense */
  const canSplit = (voci) => (voci.translations ?? []).length > 1;
  /** the first sense of the word, into which this one can be merged; null for the first sense itself */
  const mergeTarget = (voci) => {
    const first = allSenses(voci.original)[0];
    return first && first.id !== voci.id ? first : null;
  };

  /**
   * whether a sense needs an example sentence: practice tells the senses of a word apart by them, so each
   * sense of a split word should have one
   */
  const needsExample = (voci) => isNumbered(voci) && (voci.examples ?? []).length === 0;
  /** whether the AI can suggest example sentences for this user */
  const canSuggestExamples = () => Boolean(ai?.available());

  const replace = (updated) =>
    vocis.update(vocis.peek().map((voci) => (voci.id === updated.id ? updated : voci)));
  /** saving a sentence and the AI, for the example drafts in the list and the split dialog */
  const exampleDeps = { addExample: (id, sentence) => service.addExample(id, sentence), onSaved: replace, ai };
  const draft = new State(null); // the example sentence being written in the list, or null

  /** the example sentence being written for this sense, right in its card; null if none is */
  const draftFor = (voci) => {
    const current = draft.subscribe();
    return current?.voci.id === voci.id ? current : null;
  };

  /** opens a sentence input right in the card of a sense, instead of the whole editor */
  function addExampleTo(voci) {
    draft.update(createExampleDraft(voci, exampleDeps));
  }

  /** opens the sentence input of a sense and lets the AI suggest a sentence into it, to check first */
  function suggestExampleFor(voci) {
    addExampleTo(voci);
    return draft.peek().suggest();
  }

  function closeDraft() {
    draft.update(null);
  }

  /** adds the sentence to its sense and closes the input; on failure it stays with the error */
  async function saveDraft() {
    const current = draft.peek();
    if (current && (await current.save()) && draft.peek() === current) closeDraft();
  }

  /** Splits a word into two senses, see SplitModel.js. Throws if the service fails. */
  async function split(id, positions) {
    const result = await service.splitVoci(id, positions);
    replace(result.source);
    vocis.update([...vocis.peek(), result.created]);
    timeline.refresh();
    return result;
  }
  const splitter = createSplitModel(split, exampleDeps);

  /** merges the sense `otherId` into the sense `id`, which keeps its level */
  async function merge(id, otherId) {
    try {
      const merged = await service.mergeVoci(id, otherId);
      vocis.update(
        vocis
          .peek()
          .filter((voci) => voci.id !== otherId)
          .map((voci) => (voci.id === merged.id ? merged : voci)),
      );
      error.update(null);
      timeline.refresh(); // the other sense's history went with it
    } catch (e) {
      error.update(e.message);
    }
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
    splitter.close();
    closeDraft();
    timeline.clear();
    vocis.update([]);
    error.update(null);
    query.update("");
    selectedTags.update([]);
    expanded.update(new Set());
    sort.update(SORTS[0].sort);
  }

  return {
    vocis,
    error,
    sort,
    query,
    selectedTags,
    filterTags,
    isTagSelected,
    toggleTag,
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
    isNumbered,
    senseNumber: senseNumberOf,
    headwordIpa,
    headwordGrammar,
    senseGrammar,
    canSplit,
    mergeTarget,
    needsExample,
    canSuggestExamples,
    addExampleTo,
    suggestExampleFor,
    draftFor,
    closeDraft,
    saveDraft,
    openSplit: (voci) => splitter.open(voci),
    merge,
    splitter, // the split dialog, see SplitModel.js
    edit, // the word editor, see WordEditModel.js
    timeline, // words per level over time, see LevelTimelineModel.js; load it on the word list page
    clear,
  };
}
