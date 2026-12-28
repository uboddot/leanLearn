import { State } from "../laf/index.js";

/** language of the words; Finnish -> English for now */
export const LANG = "fi";

// Finnish inflection, in the order of Wiktionary's tables; tags as Wiktionary names them
export const CASES = [
  "nominative",
  "genitive",
  "partitive",
  "accusative",
  "inessive",
  "elative",
  "illative",
  "adessive",
  "ablative",
  "allative",
  "essive",
  "translative",
  "abessive",
  "instructive",
  "comitative",
];
/** Finnish names of the cases, shown in the declension table */
const CASE_NAMES = {
  nominative: "nominatiivi",
  genitive: "genetiivi",
  partitive: "partitiivi",
  accusative: "akkusatiivi",
  inessive: "inessiivi",
  elative: "elatiivi",
  illative: "illatiivi",
  adessive: "adessiivi",
  ablative: "ablatiivi",
  allative: "allatiivi",
  essive: "essiivi",
  translative: "translatiivi",
  abessive: "abessiivi",
  instructive: "instruktiivi",
  comitative: "komitatiivi",
};
export const MOODS = ["indicative", "conditional", "imperative", "potential"];
export const TENSES = ["present", "past", "perfect", "pluperfect"];
export const VOICES = ["active", "passive"];
const PERSONS = [
  { person: "minä", tags: ["first-person", "singular"] },
  { person: "sinä", tags: ["second-person", "singular"] },
  { person: "hän", tags: ["third-person", "singular"] },
  { person: "me", tags: ["first-person", "plural"] },
  { person: "te", tags: ["second-person", "plural"] },
  { person: "he", tags: ["third-person", "plural"] },
];
const PASSIVE = [{ person: "passive", tags: ["passive"] }];
// tags of possessive forms (taloni "my house"), which are not part of the plain declension
const POSSESSIVE_TAGS = [
  "first-person",
  "second-person",
  "third-person",
  "possessive",
  "singular-possessive",
  "plural-possessive",
];

/**
 * @typedef {{form: string, tags: string[]}} WordForm
 * @typedef {{form: string, rare: boolean}} Cell one form in a table cell
 */

/** @param {WordForm[]} forms */
function cell(forms) {
  const seen = new Set();
  return forms
    .filter(({ form }) => !seen.has(form) && seen.add(form))
    .map(({ form, tags }) => ({ form, rare: tags.includes("rare") }));
}

/**
 * The case of a declension form. Wiktionary tags the accusative as "accusative nominative" or
 * "accusative genitive" because it takes their forms, so those belong to the accusative only.
 * @param {WordForm} form
 */
const caseOf = ({ tags }) =>
  tags.includes("accusative") ? "accusative" : CASES.find((c) => tags.includes(c));

/**
 * Declension table: one row per case that has forms, without possessive forms.
 * @param {WordForm[]} forms
 * @returns {{case: string, singular: Cell[], plural: Cell[]}[]} case is the Finnish name
 */
export function declension(forms) {
  const plain = forms.filter(({ tags }) => !tags.some((t) => POSSESSIVE_TAGS.includes(t)));
  return CASES.map((c) => {
    const inCase = plain.filter((f) => caseOf(f) === c);
    return {
      case: CASE_NAMES[c],
      singular: cell(inCase.filter(({ tags }) => tags.includes("singular"))),
      plural: cell(inCase.filter(({ tags }) => tags.includes("plural"))),
    };
  }).filter((row) => row.singular.length > 0 || row.plural.length > 0);
}

/**
 * Conjugation grid for one mood, tense and voice: one row per person that has forms (or one
 * passive row), with the affirmative and the negative form.
 * @param {WordForm[]} forms
 * @param {{mood: string, tense: string, voice: string}} selection
 * @returns {{person: string, affirmative: Cell[], negative: Cell[]}[]}
 */
export function conjugation(forms, { mood, tense, voice }) {
  const passive = voice === "passive";
  const selected = forms.filter(
    ({ tags }) =>
      tags.includes(mood) && tags.includes(tense) && tags.includes("passive") === passive,
  );
  return (passive ? PASSIVE : PERSONS)
    .map(({ person, tags }) => {
      const ofPerson = selected.filter((f) => tags.every((t) => f.tags.includes(t)));
      return {
        person,
        affirmative: cell(ofPerson.filter((f) => !f.tags.includes("negative"))),
        negative: cell(ofPerson.filter((f) => f.tags.includes("negative"))),
      };
    })
    .filter((row) => row.affirmative.length > 0 || row.negative.length > 0); // e.g. no imperative of minä
}

/** whether any form carries all the tags */
const hasForm = (forms, ...tags) => forms.some((f) => tags.every((t) => f.tags.includes(t)));

/** the selected option if it is available, else the first available one */
const pick = (selected, options) => (options.includes(selected) ? selected : options[0]);

/**
 * Presentation model of a word's forms: the declension table of a noun or adjective, or the
 * conjugation grid of a verb, where mood, tense and voice are selected. Loads on first open.
 * Without a part of speech (e.g. for a saved word) every part of speech with a table is offered.
 * @param {{forms: (lang: string, word: string) => Promise<{pos: string, forms: WordForm[]}[]>}} service
 * @param {string} lang
 * @param {{word: string, lemma: string, pos?: string}} entry the looked up word and its lemma
 */
export function createFormsModel(service, lang, entry) {
  const open = new State(false);
  const loading = new State(false);
  const error = new State(null);
  const tables = new State(null); // [{pos, forms}], null until loaded
  const pos = new State(entry.pos);
  const mood = new State(MOODS[0]);
  const tense = new State(TENSES[0]);
  const voice = new State(VOICES[0]);

  const posOptions = () => [...new Set((tables.subscribe() ?? []).map((t) => t.pos))];
  const selectedPos = () => pick(pos.subscribe(), posOptions()) ?? entry.pos;
  const isVerb = () => selectedPos() === "verb";

  const all = () =>
    (tables.subscribe() ?? []).filter((t) => t.pos === selectedPos()).flatMap((t) => t.forms);

  const moods = () => MOODS.filter((m) => hasForm(all(), m));
  const selectedMood = () => pick(mood.subscribe(), moods());
  const tenses = () => TENSES.filter((t) => hasForm(all(), selectedMood(), t));
  const selectedTense = () => pick(tense.subscribe(), tenses());
  const voices = () =>
    VOICES.filter((v) =>
      all().some(
        ({ tags }) =>
          tags.includes(selectedMood()) && tags.includes("passive") === (v === "passive"),
      ),
    );
  const selectedVoice = () => pick(voice.subscribe(), voices());

  const declensionRows = () => declension(all());
  const conjugationRows = () =>
    moods().length === 0
      ? []
      : conjugation(all(), {
          mood: selectedMood(),
          tense: selectedTense(),
          voice: selectedVoice(),
        });

  /**
   * Group, stem and past participle of the selected verb, each null if unknown; null if it is no
   * verb or none of them is known (the backend sends them only for Finnish verbs).
   * @returns {{group: number|null, stem: string|null, pastParticiple: string|null}|null}
   */
  const verbInfo = () => {
    if (!isVerb()) return null;
    const verb = (tables.subscribe() ?? []).find((t) => t.pos === selectedPos() && t.verb)?.verb;
    const info = {
      group: verb?.group ?? null,
      stem: verb?.stem ?? null,
      pastParticiple: verb?.pastParticiple ?? null,
    };
    return Object.values(info).some((v) => v !== null) ? info : null;
  };

  /** whether there is a table to show; independent of the selection, so it can gate the view */
  const hasTable = () => (isVerb() ? moods().length > 0 : declensionRows().length > 0);
  const empty = () => tables.subscribe() !== null && !hasTable();

  /** whether a form is the word that was looked up, e.g. taloon in the table of talo */
  const isLookedUp = (form) => form === entry.word;

  /** opens the grid at the mood, tense and voice of the looked up word, e.g. menin -> past */
  function selectLookedUp() {
    const found = all().find(
      ({ form, tags }) => isLookedUp(form) && MOODS.some((m) => tags.includes(m)),
    );
    if (!found) return;
    mood.update(MOODS.find((m) => found.tags.includes(m)));
    tense.update(TENSES.find((t) => found.tags.includes(t)) ?? TENSES[0]);
    voice.update(found.tags.includes("passive") ? "passive" : "active");
  }

  async function load() {
    loading.update(true);
    error.update(null);
    try {
      const found = await service.forms(lang, entry.lemma);
      tables.update(entry.pos ? found.filter((t) => t.pos === entry.pos) : found);
      if (isVerb()) selectLookedUp();
    } catch (e) {
      error.update(e.message);
    } finally {
      loading.update(false);
    }
  }

  /** opens the forms, loading them the first time */
  async function show() {
    open.update(true);
    if (tables.peek() === null && !loading.peek()) await load();
  }

  async function toggle() {
    if (open.peek()) open.update(false);
    else await show();
  }

  return {
    open,
    loading,
    error,
    posOptions,
    selectedPos,
    isVerb,
    moods,
    tenses,
    voices,
    selectedMood,
    selectedTense,
    selectedVoice,
    declensionRows,
    conjugationRows,
    verbInfo,
    hasTable,
    empty,
    isLookedUp,
    show,
    toggle,
    selectPos: (p) => pos.update(p),
    selectMood: (m) => mood.update(m),
    selectTense: (t) => tense.update(t),
    selectVoice: (v) => voice.update(v),
  };
}

/**
 * Which saved word's forms are shown, e.g. in a modal. Keeps one forms model per word, so a
 * word's forms load only once.
 * @param {{forms: (lang: string, word: string) => Promise<object[]>}} service
 */
export function createSavedWordForms(service) {
  const shown = new State(null); // {voci, forms} whose forms are shown, or null
  let byWord = new Map();

  /** shows the forms of a saved word; resolves once they are loaded */
  async function show(voci) {
    const word = voci.original;
    if (!byWord.has(word)) byWord.set(word, createFormsModel(service, LANG, { word, lemma: word }));
    const forms = byWord.get(word);
    shown.update({ voci, forms });
    await forms.show();
  }

  function close() {
    shown.update(null);
  }

  function clear() {
    close();
    byWord = new Map();
  }

  return { shown, show, close, clear };
}
