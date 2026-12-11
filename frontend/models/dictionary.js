/**
 * Pure helpers that show a saved word like a dictionary entry. The first translation is the main one;
 * the others are shown on request.
 * @typedef {{original: string, pos?: string | null, translations?: {text: string}[]}} Voci
 */

/** @param {Voci} voci @returns {string[]} all translations in their order */
export const translationTexts = (voci) => (voci?.translations ?? []).map((t) => t.text);

/** @param {Voci} voci @returns {string} the first translation, "" if there is none */
export const mainTranslation = (voci) => translationTexts(voci)[0] ?? "";

/** @param {Voci} voci @returns {string[]} the translations after the main one */
export const otherTranslations = (voci) => translationTexts(voci).slice(1);

/**
 * The label of the toggle that shows the other translations: "+2 more" while they are hidden, "Show
 * less" while they are shown.
 * @param {Voci} voci
 * @param {boolean} expanded
 */
export const moreLabel = (voci, expanded) =>
  expanded ? "Show less" : `+${otherTranslations(voci).length} more`;
