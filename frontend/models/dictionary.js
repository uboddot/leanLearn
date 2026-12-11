/**
 * Pure helpers that show a word like a dictionary entry: the grammar line, the part of speech and the
 * translations with their notes and labels. The first translation is the main one; the others are shown
 * on request. They work for saved words and for dictionary lookups alike.
 * @typedef {{
 *   kotusType?: number | null, verbGroup?: number | null, stem?: string | null,
 *   pastParticiple?: string | null, genitive?: string | null, partitive?: string | null,
 *   pluralPartitive?: string | null,
 * }} Grammar
 * @typedef {{text: string, note?: string | null, labels?: string[]}} Translation
 * @typedef {{original?: string, pos?: string | null, grammar?: Grammar | null, translations?: Translation[]}} Voci
 * @typedef {{text: string, note: string | null, labels: string}} ShownTranslation labels joined for display
 */

/** the parts of speech offered when a word is edited, in the dictionary's codes */
export const POS_CODES = [
  "noun",
  "verb",
  "adj",
  "adv",
  "pron",
  "num",
  "name",
  "conj",
  "intj",
  "postp",
  "prep",
  "particle",
  "phrase",
];

const POS_LABELS = {
  adj: "adjective",
  adv: "adverb",
  conj: "conjunction",
  det: "determiner",
  intj: "interjection",
  name: "proper noun",
  num: "numeral",
  postp: "postposition",
  prep: "preposition",
  pron: "pronoun",
};

/** "adj" -> "adjective"; codes without a longer name, like "noun", stay as they are */
export const posLabel = (pos) => POS_LABELS[pos] ?? pos;

/**
 * The grammar of a word as short parts in dictionary order, for a line joined with " · ":
 * ["noun", "talon, taloa, taloja", "Kotus 1"] or ["verb", "type 3", "stem tule-", "pp. tullut", "Kotus 67"].
 * Unknown parts are left out.
 * @param {Voci} voci a saved word or a dictionary entry
 * @param {{withPos?: boolean}} [options] withPos false leaves out the part of speech, e.g. where it is shown already
 * @returns {string[]}
 */
export function grammarLine(voci, { withPos = true } = {}) {
  const grammar = voci?.grammar ?? {};
  const parts = [];
  if (withPos && voci?.pos) parts.push(posLabel(voci.pos));
  if (grammar.verbGroup != null) parts.push(`type ${grammar.verbGroup}`);
  if (grammar.stem) parts.push(`stem ${grammar.stem}-`);
  if (grammar.pastParticiple) parts.push(`pp. ${grammar.pastParticiple}`);
  const cases = [grammar.genitive, grammar.partitive, grammar.pluralPartitive].filter(Boolean);
  if (cases.length > 0) parts.push(cases.join(", "));
  if (grammar.kotusType != null) parts.push(`Kotus ${grammar.kotusType}`);
  return parts;
}

/** @param {Voci} voci @returns {string[]} all translations in their order */
export const translationTexts = (voci) => (voci?.translations ?? []).map((t) => t.text);

/** @param {Voci} voci @returns {string} the first translation, "" if there is none */
export const mainTranslation = (voci) => translationTexts(voci)[0] ?? "";

/**
 * A translation or dictionary meaning ready to show: labels in front, the note after it.
 * @param {Translation} translation
 * @returns {ShownTranslation}
 */
export const shown = (translation) => ({
  text: translation.text,
  note: translation.note || null,
  labels: (translation.labels ?? []).join(", "),
});

/** @param {Voci} voci @returns {ShownTranslation | null} the main translation, null if there is none */
export const firstTranslation = (voci) => {
  const first = voci?.translations?.[0];
  return first ? shown(first) : null;
};

/** @param {Voci} voci @returns {ShownTranslation[]} the translations after the main one */
export const otherTranslations = (voci) => (voci?.translations ?? []).slice(1).map(shown);

/**
 * The label of the toggle that shows the other translations: "+2 more" while they are hidden, "Show
 * less" while they are shown.
 * @param {Voci} voci
 * @param {boolean} expanded
 */
export const moreLabel = (voci, expanded) =>
  expanded ? "Show less" : `+${otherTranslations(voci).length} more`;
