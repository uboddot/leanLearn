import { State } from "../laf/index.js";
import {
  firstTranslation,
  grammarLine,
  mainTranslation,
  moreLabel,
  otherTranslations,
  posLabel,
  senseNumber,
  sensesOf,
} from "./dictionary.js";
import { createSavedWordForms } from "./FormsModel.js";
import { isScene, phraseText, phraseTranslation, sceneTitle } from "./PhraseListModel.js";
import { createSceneModel } from "./SceneModel.js";
import { tagsOf } from "./TagInputModel.js";
import { createWordEditor } from "./WordEditModel.js";

export const LEVELS = [
  { level: 1, label: "Unknown" },
  { level: 2, label: "Learning" },
  { level: 3, label: "Familiar" },
  { level: 4, label: "Well practiced" },
];

/** after how many days an item of each level is due for repetition, counted from its last answer */
const DAYS_UNTIL_DUE = { 1: 1, 2: 2, 3: 3, 4: 7 };

/**
 * The calendar day of a time in the local time zone, as a day number. Built from the local date, so the
 * difference of two days is whole also when the clocks change in between.
 * @param {Date} date
 */
const localDay = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

const NO_RESULTS = { KNOWN: 0, STAY: 0, RESET: 0, REDO: 0, DONE: 0 };

/** after this many redos of one card in a session, the card can also be bumped down */
export const REDOS_TO_BUMP_DOWN = 4;

/** what a session practices; kept between sessions */
export const SOURCES = [
  { source: "words", label: "Words" },
  { source: "phrases", label: "Phrases" },
  { source: "both", label: "Both" },
];

/** which language a card shows first, the other one is asked; kept between sessions */
export const DIRECTIONS = [
  { direction: "finnish", label: "Finnish first" },
  { direction: "translation", label: "Translation first" },
  { direction: "mixed", label: "Mixed" },
];

/**
 * the arrow key of each answer, for practicing without the mouse; "RESET" has none. "KNOWN" and "DONE" share one,
 * as a card never offers both
 */
export const ANSWER_KEYS = { REDO: "ArrowLeft", STAY: "ArrowDown", KNOWN: "ArrowRight", DONE: "ArrowRight" };

/** how long the button of an answer chosen with a key shows it before the answer is given */
const PRESS_FEEDBACK_MS = 200;

/**
 * whether a key reveals a card: a character, Space, Enter or an arrow. Not modifiers, Tab, Escape or function
 * keys like F5, which the browser and the page keep for themselves
 */
const revealsCard = (key) => key.length === 1 || key === "Enter" || key.startsWith("Arrow");

/** how many cards a session has at most, until the user chooses another number */
export const DEFAULT_SIZE = 20;

/** a typed number rounded to a whole one, null if it is empty, not a number or below 1 */
function wholeNumber(value) {
  const number = Math.round(Number(value));
  return String(value).trim() === "" || !Number.isFinite(number) || number < 1 ? null : number;
}

/** "1 word", "3 phrases" */
const countOf = (count, kind) => `${count} ${kind}${count === 1 ? "" : "s"}`;

/** Fisher-Yates shuffle into a new array. */
function shuffleCopy(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Splits a sentence into parts, marking every occurrence of the word as bold, case-insensitively. The
 * whole surrounding word is marked, so an inflected form counts: "talo" marks "talossa". A form with a
 * changed stem (käsi -> käden) is not found and stays plain.
 * @param {string} sentence
 * @param {string} word
 * @returns {{text: string, bold: boolean}[]}
 */
export function highlight(sentence, word) {
  const needle = word.trim();
  if (needle === "") return [{ text: sentence, bold: false }];
  const pattern = new RegExp(`[\\p{L}\\p{M}\\p{N}]*${escapeRegExp(needle)}[\\p{L}\\p{M}\\p{N}]*`, "giu");
  const parts = [];
  let end = 0;
  for (const match of sentence.matchAll(pattern)) {
    if (match.index > end) parts.push({ text: sentence.slice(end, match.index), bold: false });
    parts.push({ text: match[0], bold: true });
    end = match.index + match[0].length;
  }
  if (end < sentence.length) parts.push({ text: sentence.slice(end), bold: false });
  return parts;
}

/**
 * Presentation model of the practice page: choose a level, what to practice (words, phrases or both), a tag and how
 * many cards at most, go through a random pick of its items in random order, then see a summary. Every item is tagged with its kind, "word" or
 * "phrase", which says how it is shown and practiced. A word card shows either the word or one of its example
 * sentences; revealed, it shows the main translation and, on request, the other ones. A phrase card shows the
 * lines of a phrase; revealed, their translations. A scene card is a role play with its own SceneModel; after its
 * last turn the card counts as revealed, and the answer sets the level of the whole scene.
 *
 * Instead of a level, the recommended session practices every item that is due today, of all levels, see isDue, and
 * a session by tags the items with any of the picked tags, of all levels, up to a number of its own or all of them.
 *
 * The direction says which language a card shows first: Finnish, the translation, or a random one per card, which
 * the card keeps for the session. A translation-first card shows nothing that gives the Finnish away until it is
 * revealed. A scene, which asks both ways already, and a word without translation are never translation-first.
 *
 * The answers to a revealed card: "KNOWN" moves it up a level, "STAY" leaves its level as is, "REDO" changes nothing
 * on the server and puts the card back at the end of the queue, so it comes again. After REDOS_TO_BUMP_DOWN redos
 * of a card, "RESET" can bump it down to level 1. The cards still to come can be shuffled at any time; the first
 * time a redone card is about to come again, they are shuffled once on their own.
 *
 * With the level progression switched off, a session only repeats: the answers are "REDO" and "DONE", which
 * finishes the card for this session, and nothing goes to the server. The switch is back on after the session.
 *
 * During a session the overview lists the cards behind one of the counts of tally(), each with its translation on
 * request. Looking at it changes nothing in the session.
 * @param {{
 *   getVocis: () => Promise<object[]>,
 *   practiceVoci: (id: string, result: "KNOWN" | "STAY" | "RESET") => Promise<object>,
 *   updateVoci: (id: string, voci: import("./WordEditModel.js").VociText) => Promise<object>,
 *   getTags?: () => Promise<{name: string}[]>,
 * }} service
 * @param {{
 *   forms: (lang: string, word: string) => Promise<object[]>,
 *   lookup?: (lang: string, word: string) => Promise<object[]>,
 * }} [dictionary] for the forms of a word and for filling a word from the dictionary
 * @param {(items: object[]) => object[]} shuffle injectable for tests
 * @param {() => number} random in [0, 1), picks the sentence of a card; injectable for tests
 * @param {import("./WordEditModel.js").ExampleAi} [ai] for example sentences the AI suggests in the editor
 * @param {{
 *   getPhrases: () => Promise<object[]>,
 *   practicePhrase: (id: string, result: "KNOWN" | "STAY" | "RESET") => Promise<object>,
 * }} [phraseService] for the phrases; without it only words are practiced
 * @param {number} pressDelay ms between a key choosing an answer and giving it, so its button can show it; for tests
 * @param {() => Date} now the current time, decides what is due; injectable for tests
 */
export function createPracticeModel(
  service,
  dictionary,
  shuffle = shuffleCopy,
  random = Math.random,
  ai,
  phraseService,
  pressDelay = PRESS_FEEDBACK_MS,
  now = () => new Date(),
) {
  const words = new State([]); // all words of the user, kind "word", for the counts per level and the other senses
  const phrases = new State([]); // all phrases and scenes of the user, kind "phrase"
  const source = new State("words"); // what a session practices: "words" | "phrases" | "both"; kept between sessions
  const direction = new State("finnish"); // "finnish" | "translation" | "mixed", see DIRECTIONS; kept between sessions
  const tag = new State(null); // only items with this tag are practiced, null for all; kept between sessions
  const size = new State(DEFAULT_SIZE); // how many cards a session has at most; kept between sessions
  const level = new State(null); // the level being practiced, null while choosing or in a session of all levels
  const mixed = new State(null); // the session of all levels that runs or shows its summary: "recommended" | "tags"
  const pickedTags = new State([]); // the tags of a session by tags; kept between sessions
  const tagSize = new State(DEFAULT_SIZE); // how many cards a session by tags has at most, null for all; kept too
  const progression = new State(true); // whether answers change levels; off for one session at most, see back()
  const levelsOffNotice = new State(false); // whether a session without progression waits for the user to see that
  const queue = new State([]); // the items of the running session, words and phrases mixed
  const translationFirst = new State(new Set()); // the cards of the session that ask for the Finnish, by keyOf(item)
  const index = new State(0);
  const revealed = new State(false);
  const allTranslations = new State(false); // whether the revealed card shows all translations; new per card
  const busy = new State(false);
  const results = new State(NO_RESULTS);
  const error = new State(null);
  const prompt = new State("word"); // what a card shows: "word" | "sentence"; kept between sessions
  const sentencePick = new State(0); // in [0, 1), chooses the sentence of the card; new per card
  const scene = new State(null); // the role play of the current scene card, see SceneModel.js; null for other cards
  const redos = new State({}); // how often each card of the session was redone, by keyOf(item)
  const pressed = new State(null); // the answer a key chose, shown on its button until it is given; else null
  const overview = new State(null); // the part of the session the overview lists: "todo" | "redo" | "done"; else null
  const overviewOpened = new State([]); // the keys of its entries that show their translation
  let pressTimer = 0;
  let autoShuffled = false; // whether the session shuffled itself before the first card came again
  const forms = createSavedWordForms(dictionary);
  const asWord = (voci) => ({ ...voci, kind: "word" });
  const asPhrase = (phrase) => ({ ...phrase, kind: "phrase" });
  /** per kind: the State with its items, how an item from the service is tagged, and how it is practiced */
  const kinds = {
    word: { list: words, tag: asWord, practice: (id, result) => service.practiceVoci(id, result) },
    phrase: { list: phrases, tag: asPhrase, practice: (id, result) => phraseService.practicePhrase(id, result) },
  };
  /** an item's key in the session; a word and a phrase may share an id */
  const keyOf = (item) => `${item.kind}:${item.id}`;
  const replace = (list, updated) =>
    list.map((item) => (item.kind === updated.kind && item.id === updated.id ? updated : item));
  // the session goes on with the edited word; its level is unchanged
  const edit = createWordEditor(
    service,
    (saved) => {
      const updated = asWord(saved);
      words.update(replace(words.peek(), updated));
      queue.update(replace(queue.peek(), updated));
    },
    undefined,
    dictionary,
    ai,
  );

  /** "choose" | "practice" | "done" */
  const phase = () => {
    if (mixed.subscribe() === null && level.subscribe() === null) return "choose";
    return index.subscribe() < queue.subscribe().length ? "practice" : "done";
  };
  const current = () => queue.subscribe()[index.subscribe()] ?? null;
  /** how often the current card was redone in this session */
  const currentRedos = () => {
    const item = current();
    return item ? (redos.subscribe()[keyOf(item)] ?? 0) : 0;
  };
  /** whether the current card can be bumped down: only after enough redos */
  const canBumpDown = () => currentRedos() >= REDOS_TO_BUMP_DOWN;
  /**
   * the answers to the current card from worst to best; "RESET" only once it can be bumped down. Without level
   * progression only "REDO" and "DONE"
   */
  const answers = () => {
    if (!progression.subscribe()) return ["REDO", "DONE"];
    return canBumpDown() ? ["REDO", "RESET", "STAY", "KNOWN"] : ["REDO", "STAY", "KNOWN"];
  };
  /** shuffling needs at least two cards to come, the current one included */
  const canShuffle = () => queue.subscribe().length - index.subscribe() > 1;
  /** "word" | "phrase": which card the view shows for the current item; null without one */
  const currentKind = () => current()?.kind ?? null;
  /** the current item if it is a word, else null; the word-only derivations below build on it */
  const currentWord = () => (currentKind() === "word" ? current() : null);
  /** the current item if it is a phrase or scene, else null */
  const currentPhrase = () => (currentKind() === "phrase" ? current() : null);
  /** the lines of the current phrase or scene in their order, with speakers in a scene; [] for a word */
  const currentLines = () => currentPhrase()?.lines ?? [];
  /** whether the current item is a scene, whose lines have speakers */
  const currentIsScene = () => (currentPhrase() ? isScene(currentPhrase()) : false);
  /** the role play of the current scene card, null for a word or plain phrase */
  const currentScene = () => scene.subscribe();
  /** whether the current card shows the translation and asks for the Finnish, instead of the other way round */
  const asksFinnish = () => {
    const item = current();
    if (!item || !translationFirst.subscribe().has(keyOf(item))) return false;
    return item.kind === "word" ? mainTranslation(item) !== "" : !isScene(item);
  };
  /** whether the current card may show Finnish: always, unless it asks for it and is not revealed yet */
  const showsFinnish = () => !asksFinnish() || revealed.subscribe();
  /** all senses of the current word, the current one included, in their order */
  const currentSenses = () => (currentWord() ? sensesOf(words.subscribe(), currentWord().original) : []);
  /** "sense 2 of 2", which meaning of its word an item is; "" for a word with one sense */
  const senseLabelOf = (word) => {
    const count = sensesOf(words.subscribe(), word.original).length;
    return count > 1 ? `sense ${senseNumber(words.subscribe(), word)} of ${count}` : "";
  };
  /**
   * the sense of the current word before the reveal, so the user knows which meaning is asked, see senseLabelOf;
   * "" on a card that shows the meaning and asks for the word
   */
  const currentSenseLabel = () => (currentWord() && !asksFinnish() ? senseLabelOf(currentWord()) : "");
  /**
   * Which meaning a card of a word with several senses asks for, as the sense's first example sentence with
   * the word in bold: `as in "Aurinko paistaa."`. Null for a word with one sense, a sense without examples
   * (then the card says "sense 2 of 2") or a card that shows a sentence already or asks for the word.
   * @returns {{text: string, bold: boolean}[] | null}
   */
  const currentSenseExample = () => {
    if (asksFinnish()) return null;
    const example = currentExamples()[0];
    if (currentSenses().length < 2 || !example || cardSentence()) return null;
    return highlight(example, currentWord().original);
  };
  /** the main translations of the word's other senses, shown after the reveal so the answer is clear */
  const currentOtherSenses = () =>
    currentSenses()
      .filter((sense) => sense.id !== currentWord().id)
      .map(mainTranslation)
      .filter(Boolean);
  /** example sentences of the current word; the view shows them with the translation */
  const currentExamples = () => currentWord()?.examples ?? [];
  /**
   * The sentence shown instead of the word, split into parts with the word in bold; null when the card
   * shows the word, also for a word without sentences, or asks for it. Stays the same for a card, also after an edit.
   * @returns {{text: string, bold: boolean}[] | null}
   */
  const cardSentence = () => {
    const examples = currentExamples();
    if (prompt.subscribe() !== "sentence" || examples.length === 0 || asksFinnish()) return null;
    const sentence = examples[Math.floor(sentencePick.subscribe() * examples.length)];
    return highlight(sentence, currentWord().original);
  };
  /** in sentence mode, the current word has no sentence to show; not on a card that asks for the word */
  const noSentence = () =>
    currentWord() !== null &&
    prompt.subscribe() === "sentence" &&
    currentExamples().length === 0 &&
    !asksFinnish();

  /** the first translation of the current word, shown large once revealed */
  const currentTranslation = () => (currentWord() ? mainTranslation(currentWord()) : "");
  /** the main translation of the current word with its note and labels, null if there is none */
  const currentFirstTranslation = () => (currentWord() ? firstTranslation(currentWord()) : null);
  /** the part of speech of the current word, spelled out; shown before the reveal */
  const currentPos = () => (currentWord()?.pos ? posLabel(currentWord().pos) : "");
  /** the grammar of the current word, shown after the reveal; the pos is shown already */
  const currentGrammar = () => (currentWord() ? grammarLine(currentWord(), { withPos: false }) : []);
  /** the current word's other translations with their notes and labels, in their order */
  const currentOtherTranslations = () => (currentWord() ? otherTranslations(currentWord()) : []);
  const hasMoreTranslations = () => currentOtherTranslations().length > 0;
  /** "+2 more" or "Show less" */
  const moreTranslationsLabel = () =>
    currentWord() ? moreLabel(currentWord(), allTranslations.subscribe()) : "";

  /** shows or hides the other translations of the current card */
  function toggleAllTranslations() {
    allTranslations.update(!allTranslations.peek());
  }

  /** @param {"word" | "sentence"} mode */
  function setPrompt(mode) {
    prompt.update(mode);
  }
  /** @param {"words" | "phrases" | "both"} chosen */
  function setSource(chosen) {
    source.update(chosen);
  }
  /** @param {"finnish" | "translation" | "mixed"} chosen for the next session */
  function setDirection(chosen) {
    direction.update(chosen);
  }
  /**
   * Sets how many cards a session has at most: a whole number of at least 1. Anything else, an empty field
   * included, goes back to DEFAULT_SIZE.
   * @param {string | number} value as typed
   */
  function setSize(value) {
    size.update(wholeNumber(value) ?? DEFAULT_SIZE);
  }
  /** switches the level progression of the next session off or on again; not during a session or its summary */
  function toggleProgression() {
    if (phase() === "choose") progression.update(!progression.peek());
  }
  /** the user has seen that the session does not change levels, see begin() */
  function acknowledgeLevelsOff() {
    levelsOffNotice.update(false);
  }
  /** @param {string | null} chosen a tag, or null for all items */
  function setTag(chosen) {
    tag.update(chosen);
  }
  /**
   * The tags to choose from: "All" (null) and every tag of the words and phrases, sorted, with the chosen one
   * even if no item has it any more. None while the user has no tags, so there is nothing to choose.
   */
  const tagOptions = () => {
    const chosen = tag.subscribe();
    const names = tagsOf([...words.subscribe(), ...phrases.subscribe(), { tags: chosen === null ? [] : [chosen] }]);
    if (names.length === 0) return [];
    return [{ tag: null, label: "All" }, ...names.map((name) => ({ tag: name, label: name }))];
  };
  const isTag = (chosen) => tag.subscribe() === chosen;
  /** the items with the chosen tag; all of them without one. read is "peek" or "subscribe" */
  const withTag = (items, read) => {
    const chosen = tag[read]();
    return chosen === null ? items : items.filter((item) => (item.tags ?? []).includes(chosen));
  };
  /** all items of a source; "both" mixes words and phrases. read is "peek" or "subscribe" */
  const allOf = (chosen, read) => {
    if (chosen === "words") return words[read]();
    if (chosen === "phrases") return phrases[read]();
    return [...words[read](), ...phrases[read]()];
  };
  /** the items of a source with the chosen tag. read is "peek" or "subscribe" */
  const itemsOf = (chosen, read) => withTag(allOf(chosen, read), read);
  const atLevel = (items, lvl) => items.filter((item) => item.level === lvl);
  /** how many items of the chosen source with the chosen tag are at a level */
  const countAt = (lvl) => atLevel(itemsOf(source.subscribe(), "subscribe"), lvl).length;
  /** "12 words", "3 phrases" or "12 words · 3 phrases", after the chosen source */
  const kindCounts = (items) => {
    const chosen = source.subscribe();
    const count = (kind) => countOf(items.filter((item) => item.kind === kind).length, kind);
    const parts = [];
    if (chosen !== "phrases") parts.push(count("word"));
    if (chosen !== "words") parts.push(count("phrase"));
    return parts.join(" · ");
  };
  /** what the chosen source has at a level with the chosen tag, see kindCounts */
  const countLabel = (lvl) => kindCounts(atLevel(itemsOf(source.subscribe(), "subscribe"), lvl));

  /** the tags a session by tags can pick from: every tag of the words and phrases, sorted */
  const pickableTags = () => tagsOf([...words.subscribe(), ...phrases.subscribe()]);
  const isPicked = (name) => pickedTags.subscribe().includes(name);
  /** picks a tag for a session by tags, or drops it again */
  function togglePicked(name) {
    const picked = pickedTags.peek();
    pickedTags.update(picked.includes(name) ? picked.filter((other) => other !== name) : [...picked, name]);
  }
  /**
   * Sets how many cards a session by tags has at most; anything but a number of at least 1 means all.
   * @param {string | number | null} value as typed
   */
  function setTagSize(value) {
    tagSize.update(value === null ? null : wholeNumber(value));
  }
  /**
   * The items of the chosen source with any of the picked tags. The tag chosen for the levels does not matter here.
   * read is "peek" or "subscribe"
   */
  const pickedItems = (read) => {
    const picked = pickedTags[read]();
    return allOf(source[read](), read).filter((item) => (item.tags ?? []).some((name) => picked.includes(name)));
  };
  const canPracticeTags = () => pickedItems("subscribe").length > 0;
  /** how many items have the picked tags, "12 words", or what to do while none is picked */
  const pickedLabel = () =>
    pickedTags.subscribe().length === 0 ? "Choose one or more tags" : kindCounts(pickedItems("subscribe"));
  /** "#food, #work" */
  const pickedNames = () =>
    pickedTags
      .subscribe()
      .map((name) => `#${name}`)
      .join(", ");
  /** whether a session can hold word cards */
  const practicesWords = () => source.subscribe() !== "phrases";
  /** whether the Word / Sentence toggle matters: only for word cards that show Finnish first */
  const choosesPrompt = () => practicesWords() && direction.subscribe() !== "translation";
  /** 1-based number of the current card, for the progress bar */
  /** how many different cards the session has; a redone card counts once */
  const cardCount = () => new Set(queue.subscribe().map(keyOf)).size;
  /**
   * The cards of the session by where they stand: those not shown yet (todo) and the redone ones still to come
   * again (redo), both in the order they come up, and the answered ones (done) in the order they were finished.
   * The current card counts as still to come.
   * @returns {{todo: object[], redo: object[], done: object[]}}
   */
  const sessionParts = () => {
    const redone = redos.subscribe();
    const items = queue.subscribe();
    const at = index.subscribe();
    const lastAt = new Map(items.map((item, i) => [keyOf(item), i])); // a redone card is in the queue again
    const upcoming = items.slice(at); // each card at most once: a redo moves it
    const isRedone = (item) => (redone[keyOf(item)] ?? 0) > 0;
    return {
      todo: upcoming.filter((item) => !isRedone(item)),
      redo: upcoming.filter(isRedone),
      done: items.slice(0, at).filter((item, i) => lastAt.get(keyOf(item)) === i),
    };
  };
  /**
   * How many cards each of the sessionParts has, for the progress; they add up to total.
   * @returns {{todo: number, redo: number, done: number, total: number}}
   */
  const tally = () => {
    const { todo, redo, done } = sessionParts();
    return { todo: todo.length, redo: redo.length, done: done.length, total: cardCount() };
  };
  /**
   * A card as the overview lists it: a word or plain phrase with its translations, a scene by its title with its
   * lines. The sense label tells the senses of one word apart, "" if there is nothing to tell.
   */
  const overviewEntry = (item) => {
    const key = keyOf(item);
    if (item.kind === "word") {
      const first = firstTranslation(item);
      const translations = first ? [first, ...otherTranslations(item)] : [];
      return { key, text: item.original, senseLabel: senseLabelOf(item), translations, lines: [] };
    }
    if (isScene(item)) {
      return { key, text: sceneTitle(item), senseLabel: "", translations: [], lines: item.lines };
    }
    const translations = [{ text: phraseTranslation(item), note: null, labels: "" }];
    return { key, text: phraseText(item), senseLabel: "", translations, lines: [] };
  };
  /** the cards the open overview lists, in the order of sessionParts; [] while it is closed */
  const overviewEntries = () => {
    const part = overview.subscribe();
    return part === null ? [] : sessionParts()[part].map(overviewEntry);
  };
  /** whether an entry of the overview shows its translation */
  const isOverviewOpened = (key) => overviewOpened.subscribe().includes(key);
  /** whether an item is due: enough calendar days have passed since its last answer; it stays due until answered */
  const isDue = (item) =>
    localDay(now()) - localDay(new Date(item.levelChangedAt)) >= DAYS_UNTIL_DUE[item.level];
  /** the due items of the chosen source with the chosen tag. read is "peek" or "subscribe" */
  const dueItems = (read) => itemsOf(source[read](), read).filter(isDue);
  const hasRecommended = () => dueItems("subscribe").length > 0;
  /** what is due per level, "10 level 1 · 4 level 2", or "Nothing due today" */
  const recommendedLabel = () => {
    const due = dueItems("subscribe");
    const parts = LEVELS.map(({ level: lvl }) => ({ lvl, count: atLevel(due, lvl).length }))
      .filter(({ count }) => count > 0)
      .map(({ lvl, count }) => `${count} level ${lvl}`);
    return parts.length > 0 ? parts.join(" · ") : "Nothing due today";
  };
  /** what the running session practices: "Level 1 · Unknown", "Recommended" or "#food, #work"; "" while choosing */
  const sessionLabel = () => {
    if (mixed.subscribe() === "recommended") return "Recommended";
    if (mixed.subscribe() === "tags") return pickedNames();
    const found = LEVELS.find((l) => l.level === level.subscribe());
    return found ? `Level ${found.level} · ${found.label}` : "";
  };
  /** the sessionLabel, saying so when the levels stay as they are: "Recommended · Levels off" */
  const levelLabel = () => {
    const label = sessionLabel();
    return label === "" || progression.subscribe() ? label : `${label} · Levels off`;
  };
  /** the title of the summary after a session */
  const doneTitle = () => {
    if (mixed.subscribe() === "recommended") return "Done with today's recommendations!";
    return `Done with ${mixed.subscribe() === "tags" ? pickedNames() : `level ${level.subscribe()}`}!`;
  };
  let requested = null; // a level to start once the words are loaded, see request()

  /** {voci, forms, translation} of the shown forms or null; the translation is null until revealed */
  const shownForms = () => {
    const shown = forms.shown.subscribe();
    if (!shown) return null;
    return { ...shown, translation: revealed.subscribe() ? mainTranslation(shown.voci) : null };
  };

  /** the current item, read without subscribing */
  const peekCurrent = () => queue.peek()[index.peek()] ?? null;

  /** shuffles the queue from a position on; the cards before it stay in place */
  const shuffleFrom = (at) => {
    const items = queue.peek();
    queue.update([...items.slice(0, at), ...shuffle(items.slice(at))]);
  };

  /** shows the card at a position, fresh and unrevealed */
  function showCard(at) {
    revealed.update(false);
    allTranslations.update(false);
    sentencePick.update(random());
    index.update(at);
    playScene();
  }

  /**
   * Goes on to the next card. Just before the first redone card would come again, the cards still to come are
   * shuffled, once per session, so the redone cards do not come back in the order they were redone.
   */
  function next() {
    const at = index.peek() + 1;
    const upcoming = queue.peek()[at];
    if (!autoShuffled && upcoming && (redos.peek()[keyOf(upcoming)] ?? 0) > 0) {
      autoShuffled = true;
      shuffleFrom(at);
    }
    showCard(at);
  }

  /** a new role play when the current card is a scene; its end reveals the card, so the answers follow */
  function playScene() {
    const item = peekCurrent();
    scene.update(item?.kind === "phrase" && isScene(item) ? createSceneModel(item, { onDone: reveal }) : null);
  }

  /**
   * Opens the overview of a part of the running session, all translations hidden. Ignored for a part without
   * cards and while an answer is being given, which would change the list.
   * @param {"todo" | "redo" | "done"} part
   */
  function openOverview(part) {
    if (phase() !== "practice" || busy.peek() || pressed.peek() !== null) return;
    if (sessionParts()[part].length === 0) return;
    overviewOpened.update([]);
    overview.update(part);
  }

  function closeOverview() {
    overview.update(null);
  }

  /** shows or hides the translation of an entry of the overview */
  function toggleOverviewEntry(key) {
    const opened = overviewOpened.peek();
    overviewOpened.update(opened.includes(key) ? opened.filter((other) => other !== key) : [...opened, key]);
  }

  /** shows the forms of the current word, unless they would give it away; resolves once they are loaded */
  async function showForms() {
    if (!showsFinnish()) return;
    const word = peekCurrent();
    if (word?.kind === "word") await forms.show(word);
  }

  /** Loads the words and phrases; starts the level asked for with request(), if any. */
  async function load() {
    try {
      const [vocis, saved] = await Promise.all([service.getVocis(), phraseService?.getPhrases() ?? []]);
      words.update(vocis.map(asWord));
      phrases.update(saved.map(asPhrase));
      error.update(null);
    } catch (e) {
      error.update(e.message);
      return;
    }
    if (requested !== null) {
      const lvl = requested;
      requested = null;
      back();
      start(lvl);
    }
  }

  /**
   * Asks to practice a level of the chosen source as soon as the items are loaded, e.g. from the home page before the
   * practice page opens and loads them.
   * @param {number} lvl
   */
  function request(lvl) {
    requested = lvl;
  }

  function start(lvl) {
    const selected = atLevel(itemsOf(source.peek(), "peek"), lvl);
    if (selected.length === 0) return;
    // shuffled before it is cut, so a larger level gives a random pick each session
    begin(shuffle(selected).slice(0, size.peek()));
    level.update(lvl);
  }

  /** Practices all items that are due, of every level; the session size does not cut them. */
  function startRecommended() {
    const due = dueItems("peek");
    if (due.length === 0) return;
    begin(shuffle(due));
    mixed.update("recommended");
  }

  /** Practices items with any of the picked tags, of every level: a random pick of tagSize, or all. */
  function startTags() {
    const items = pickedItems("peek");
    if (items.length === 0) return;
    begin(shuffle(items).slice(0, tagSize.peek() ?? items.length));
    mixed.update("tags");
  }

  /** whether a card of the next session shows its translation first; random for each card when mixed */
  const drawsTranslationFirst = () =>
    direction.peek() === "mixed" ? random() < 0.5 : direction.peek() === "translation";

  /** a fresh session with these cards; the caller then sets what is practiced, which shows it */
  function begin(cards) {
    translationFirst.update(new Set(cards.filter(drawsTranslationFirst).map(keyOf)));
    queue.update(cards);
    redos.update({});
    autoShuffled = false;
    results.update(NO_RESULTS);
    error.update(null);
    levelsOffNotice.update(!progression.peek());
    closeOverview();
    showCard(0);
  }

  function reveal() {
    revealed.update(true);
  }

  const count = (result) => results.update({ ...results.peek(), [result]: results.peek()[result] + 1 });

  /**
   * Answers the revealed card, see answers(). REDO stays in the session: the card goes to the end of the queue.
   * DONE finishes the card without telling the server. The others go to the server, and the card is done.
   * Ignored while a key press is about to answer.
   * @param {"KNOWN" | "STAY" | "RESET" | "REDO" | "DONE"} result
   */
  async function answer(result) {
    if (pressed.peek() === null) await give(result);
  }

  /** @param {"KNOWN" | "STAY" | "RESET" | "REDO" | "DONE"} result */
  async function give(result) {
    const item = peekCurrent();
    if (!item || !revealed.peek() || busy.peek()) return;
    if (!answers().includes(result)) return;
    if (result === "REDO") {
      const key = keyOf(item);
      redos.update({ ...redos.peek(), [key]: (redos.peek()[key] ?? 0) + 1 });
      queue.update([...queue.peek(), item]);
      count(result);
      error.update(null);
      next();
      return;
    }
    if (result === "DONE") {
      count(result);
      error.update(null);
      next();
      return;
    }
    busy.update(true);
    try {
      const { list, tag, practice } = kinds[item.kind];
      const updated = tag(await practice(item.id, result));
      list.update(replace(list.peek(), updated));
      count(result);
      error.update(null);
      next();
    } catch (e) {
      error.update(e.message);
    } finally {
      busy.update(false);
    }
  }

  /**
   * A key press during a session, for practicing without the mouse: before the reveal almost any key shows the
   * translation, except on a scene card, which is revealed by playing it; after it the arrow keys answer, see
   * ANSWER_KEYS. An answer is first marked as pressed, so its button shows which one it was, and given a moment
   * later. The view leaves out presses meant for something else, like typing in a field. Keys do nothing until
   * the notice that levels are off is acknowledged, and while the overview is open.
   * @param {string} key as in KeyboardEvent.key
   * @returns {boolean} whether the press did something, so the view can keep the browser from acting on it too
   */
  function press(key) {
    if (phase() !== "practice" || levelsOffNotice.peek() || overview.peek() !== null) return false;
    if (busy.peek() || pressed.peek() !== null) return false;
    if (!revealed.peek()) {
      if (!revealsCard(key) || isScene(peekCurrent())) return false;
      reveal();
      return true;
    }
    const result = answers().find((answerKey) => ANSWER_KEYS[answerKey] === key);
    if (!result) return false;
    pressed.update(result);
    pressTimer = setTimeout(async () => {
      await give(result);
      pressed.update(null);
    }, pressDelay);
    return true;
  }

  /** Shuffles the cards still to come, the current one included, and shows the new current card unrevealed. */
  function shuffleRest() {
    if (!canShuffle() || busy.peek()) return;
    shuffleFrom(index.peek());
    showCard(index.peek());
  }

  /** Back to choosing a level, from a running session or the summary; the next session changes levels again. */
  function back() {
    clearTimeout(pressTimer); // a key press about to answer is dropped
    pressed.update(null);
    level.update(null);
    mixed.update(null);
    queue.update([]);
    translationFirst.update(new Set());
    redos.update({});
    index.update(0);
    revealed.update(false);
    allTranslations.update(false);
    scene.update(null);
    error.update(null);
    progression.update(true);
    levelsOffNotice.update(false);
    closeOverview();
  }

  /** opens the editor for the current word */
  function editCurrent() {
    const word = peekCurrent();
    if (word?.kind === "word") edit.open(word);
  }

  function clear() {
    requested = null;
    forms.clear();
    edit.close();
    back();
    words.update([]);
    phrases.update([]);
    results.update(NO_RESULTS);
    prompt.update("word");
    source.update("words");
    direction.update("finnish");
    tag.update(null);
    size.update(DEFAULT_SIZE);
    pickedTags.update([]);
    tagSize.update(DEFAULT_SIZE);
  }

  return {
    words,
    phrases,
    source,
    direction,
    tag,
    size,
    progression,
    levelsOffNotice,
    level,
    revealed,
    pressed,
    busy,
    results,
    error,
    phase,
    current,
    currentKind,
    currentRedos,
    canBumpDown,
    answers,
    canShuffle,
    currentPhrase,
    currentLines,
    currentIsScene,
    currentScene,
    asksFinnish,
    showsFinnish,
    currentExamples,
    prompt,
    cardSentence,
    noSentence,
    allTranslations,
    currentTranslation,
    currentFirstTranslation,
    currentSenseLabel,
    currentSenseExample,
    currentOtherSenses,
    currentPos,
    currentGrammar,
    currentOtherTranslations,
    hasMoreTranslations,
    moreTranslationsLabel,
    toggleAllTranslations,
    setPrompt,
    setSource,
    setDirection,
    setSize,
    toggleProgression,
    acknowledgeLevelsOff,
    setTag,
    tagOptions,
    isTag,
    practicesWords,
    choosesPrompt,
    countAt,
    countLabel,
    tally,
    overview,
    overviewEntries,
    isOverviewOpened,
    openOverview,
    closeOverview,
    toggleOverviewEntry,
    cardCount,
    levelLabel,
    hasRecommended,
    recommendedLabel,
    doneTitle,
    tagSize,
    pickableTags,
    isPicked,
    togglePicked,
    setTagSize,
    canPracticeTags,
    pickedLabel,
    shownForms,
    load,
    request,
    start,
    startRecommended,
    startTags,
    reveal,
    answer,
    press,
    shuffleRest,
    back,
    showForms,
    closeForms: forms.close,
    edit, // the word editor, see WordEditModel.js
    editCurrent,
    clear,
  };
}
