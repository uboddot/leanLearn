import { State } from "../laf/index.js";
import { mainTranslation } from "./dictionary.js";
import { LANG } from "./FormsModel.js";

/** what a failed example suggestion tells the user, by HTTP status */
export const SUGGEST_ERRORS = {
  403: "AI features are not enabled for your account.",
  429: "You have used up today's AI requests. Try again tomorrow.",
  502: "The AI could not write an example. Try again.",
  503: "AI features are switched off on this server.",
};

/**
 * What an example draft needs: saving a sentence, and the AI for a suggestion.
 * @typedef {{
 *   addExample: (id: string, sentence: string) => Promise<object>,
 *   onSaved: (voci: object) => void,
 *   ai?: import("./WordEditModel.js").ExampleAi,
 * }} ExampleDraftDeps
 */

/**
 * One example sentence being written for one saved word, e.g. a sense after a split: typed, or suggested by
 * the AI and checked, then added to the word's examples.
 * @param {{id: string, original: string, translations?: object[], examples?: string[]}} voci
 * @param {ExampleDraftDeps} deps
 */
export function createExampleDraft(voci, { addExample, onSaved, ai }) {
  const sentence = new State("");
  const suggestion = new State(null); // {sentence, translation} the AI suggested last
  const busy = new State(false);
  const suggesting = new State(false);
  const error = new State(null);

  /** the meaning the sentence is for, e.g. "to shine" */
  const meaning = mainTranslation(voci);
  /** the word's first example, if it has one already */
  const existing = voci.examples?.[0] ?? null;
  const hasText = () => sentence.subscribe().trim() !== "";
  const canSave = () => !busy.subscribe() && hasText();
  const canSuggest = () => Boolean(ai?.available()) && !suggesting.subscribe() && !busy.subscribe();
  /** whether the AI button is shown: for users with AI features; it stays while the AI writes */
  const showsSuggest = () => Boolean(ai?.available());

  /** lets the AI write a sentence for the word's meaning into the input, to check before saving */
  async function suggest() {
    if (!canSuggest()) return;
    suggesting.update(true);
    try {
      const suggested = await ai.suggestExample(LANG, voci.id);
      sentence.update(suggested.sentence);
      suggestion.update(suggested);
      error.update(null);
    } catch (e) {
      error.update(SUGGEST_ERRORS[e.status] ?? e.message);
    } finally {
      suggesting.update(false);
    }
  }

  /** Adds the sentence to the word. @returns {Promise<boolean>} whether it was saved */
  async function save() {
    if (!canSave()) return false;
    busy.update(true);
    try {
      onSaved(await addExample(voci.id, sentence.peek().trim()));
      error.update(null);
      return true;
    } catch (e) {
      error.update(e.message);
      return false;
    } finally {
      busy.update(false);
    }
  }

  return {
    voci,
    meaning,
    existing,
    sentence,
    suggestion,
    busy,
    suggesting,
    error,
    hasText,
    canSave,
    canSuggest,
    showsSuggest,
    suggest,
    save,
  };
}
