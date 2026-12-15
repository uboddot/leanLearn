import { State } from "../laf/index.js";
import { grammarLine, posLabel, shown } from "./dictionary.js";
import { createFormsModel, LANG } from "./FormsModel.js";

const MAX_TRANSLATIONS = 20; // as many as the backend accepts
const MAX_POS = 20; // column size of voci.pos
const ENGLISH = "en";

/** what the search bar says per direction: Finnish → English (fi) or English → Finnish (en) */
const PROMPTS = {
  fi: {
    label: "Look up a Finnish word",
    placeholder: "Look up a Finnish word, e.g. taloon",
    examples: "e.g. kirja, juosta, talo…",
  },
  en: {
    label: "Look up an English word",
    placeholder: "Look up an English word, e.g. house",
    examples: "e.g. book, run, house…",
  },
};

/**
 * The word to save for a dictionary entry: the lemma with its part of speech, pronunciation and
 * grammar, and all its meanings as translations with their notes and labels, in the dictionary's order.
 * A meaning whose text came before is left out. The backend has already shortened the meanings.
 * @param {{lemma: string, pos: string, ipa?: string | null, grammar?: object | null,
 *   glosses: {text: string, note?: string | null, labels?: string[]}[]}} entry
 */
export function vociOf(entry) {
  const seen = new Set();
  const translations = [];
  for (const { text, note, labels } of entry.glosses) {
    if (text.trim() === "" || seen.has(text)) continue;
    seen.add(text);
    translations.push({ text, note: note ?? null, labels: labels ?? [] });
  }
  return {
    original: entry.lemma,
    pos: entry.pos ? entry.pos.slice(0, MAX_POS) : null,
    ipa: entry.ipa ?? null,
    grammar: entry.grammar ?? null,
    translations: translations.slice(0, MAX_TRANSLATIONS),
  };
}

/**
 * Presentation model of the word search and its result page. It searches in one of two directions:
 * Finnish → English (fi) looks the word up; each result is one part of speech of a word, and adding it
 * saves all its meanings as one word. English → Finnish (en) lists the Finnish translations of an English
 * word, grouped by part of speech and sense; looking one of them up switches back to Finnish → English.
 * @param {{
 *   lookup: (lang: string, word: string) => Promise<object[]>,
 *   forms: (lang: string, word: string) => Promise<object[]>,
 *   translations: (source: string, target: string, word: string) => Promise<object[]>,
 * }} service
 * @param {{
 *   addWord: (voci: ReturnType<typeof vociOf>) => Promise<object>,
 *   contains: (original: string, pos: string | null) => boolean,
 * }} vocabulary the word list that results are added to
 */
export function createSearchModel(service, vocabulary) {
  const query = new State(""); // search bar input
  const term = new State(""); // the word the results belong to
  const results = new State([]); // dictionary entries of a Finnish word
  const translationGroups = new State([]); // Finnish translations of an English word
  const direction = new State(LANG); // fi: Finnish → English, en: English → Finnish
  const searched = new State(LANG); // the direction the shown results belong to
  const open = new State(false); // whether the result page is shown
  const loading = new State(false);
  const adding = new State(false);
  const error = new State(null);
  let latest = 0; // only the newest search may write its results
  let inflections = new Map(); // forms models of the current results, by lemma and part of speech

  const canSearch = () => query.subscribe().trim() !== "";
  const noResults = () =>
    !loading.subscribe() &&
    !error.subscribe() &&
    (searched.subscribe() === ENGLISH ? translationGroups : results).subscribe().length === 0;

  /** what the result page says when nothing was found */
  const emptyMessage = () =>
    searched.subscribe() === ENGLISH
      ? `No Finnish translations found for “${term.subscribe()}”.`
      : "No results.";

  /** the search bar's label, and its placeholder: a sentence, or only examples in the large one */
  const label = () => PROMPTS[direction.subscribe()].label;
  const placeholder = (large = false) => {
    const prompt = PROMPTS[direction.subscribe()];
    return large ? prompt.examples : prompt.placeholder;
  };

  /** @param {"fi" | "en"} value */
  function setDirection(value) {
    if (value === LANG || value === ENGLISH) direction.update(value);
  }

  async function search() {
    const word = query.peek().trim();
    if (word === "") return;
    const request = ++latest;
    const english = direction.peek() === ENGLISH;
    term.update(word);
    searched.update(direction.peek());
    inflections = new Map();
    open.update(true);
    loading.update(true);
    error.update(null);
    results.update([]);
    translationGroups.update([]);
    try {
      if (english) {
        const found = await service.translations(ENGLISH, LANG, word);
        if (request === latest) translationGroups.update(found);
      } else {
        const found = await service.lookup(LANG, word);
        if (request === latest) results.update(found);
      }
    } catch (e) {
      if (request === latest) error.update(e.message);
    } finally {
      if (request === latest) loading.update(false);
    }
  }

  /** Looks up a Finnish word, e.g. a translation picked from the English → Finnish results. */
  function lookUp(word) {
    direction.update(LANG);
    query.update(word);
    return search();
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
  const addLabel = (entry) => (entry.pos ? `Add as ${posLabel(entry.pos)}` : "Add");

  /** the part of speech spelled out, e.g. "adjective" for adj */
  const posOf = (entry) => posLabel(entry.pos);

  /** the grammar of an entry after its part of speech, e.g. ["talon, taloa, taloja", "Kotus 1"] */
  const grammarOf = (entry) => grammarLine(entry, { withPos: false });

  /** the meanings of an entry as they will be saved: labels, text and note */
  const sensesOf = (entry) => entry.glosses.map(shown);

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
    translationGroups.update([]);
    open.update(false);
    loading.update(false);
    adding.update(false);
    error.update(null);
  }

  return {
    query,
    term,
    results,
    translationGroups,
    direction,
    open,
    loading,
    adding,
    error,
    canSearch,
    noResults,
    emptyMessage,
    label,
    placeholder,
    formOf,
    sourceUrl,
    inflection,
    isAdded,
    addLabel,
    posOf,
    grammarOf,
    sensesOf,
    setDirection,
    search,
    lookUp,
    close,
    add,
    clear,
  };
}
