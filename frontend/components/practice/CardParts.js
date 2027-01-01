import { h } from "../../laf/index.js";
import { GrammarLine, TranslationText } from "../shared/TranslationText.js";

/** the parts of a session that the practice page and focus mode share; their styles are in Practice.css */

const PROMPTS = [
  { mode: "word", label: "Word" },
  { mode: "sentence", label: "Sentence" },
];

/** a group of buttons of which one is pressed, like Word / Sentence */
export const Toggle = ({ label, options, pressed, onPick }) =>
  h(
    "div",
    { class: "practice__prompt", role: "group", "aria-label": label },
    options.map(({ value, label: text }) =>
      h(
        "button",
        {
          type: "button",
          class: "practice__toggle",
          "aria-pressed": () => String(pressed() === value),
          onClick: () => onPick(value),
        },
        text,
      ),
    ),
  );

/** Word / Sentence: what a card that shows Finnish first has on it */
export const PromptToggle = ({ model }) =>
  h(Toggle, {
    label: "Show on the card",
    options: PROMPTS.map(({ mode, label }) => ({ value: mode, label })),
    pressed: () => model.prompt.subscribe(),
    onPick: model.setPrompt,
  });

export const ShuffleButton = ({ model }) =>
  h(
    "button",
    {
      type: "button",
      class: "button button--outline",
      title: "Shuffle the cards still to come",
      disabled: () => !model.canShuffle() || model.busy.subscribe(),
      onClick: model.shuffleRest,
    },
    "Shuffle",
  );

/** the parts of a sentence, its word in bold */
const highlighted = (parts) => parts.map(({ text, bold }) => (bold ? h("strong", {}, text) : text));

/** the Finnish of a word card */
export const Word = ({ model }) => h("p", { class: "practice__word", lang: "fi" }, () => model.current()?.original);

/** the Finnish a word card asks about: the word or one of its sentences */
export const WordOrSentence = ({ model }) =>
  h(null, {}, () => {
    const parts = model.cardSentence();
    return parts ? h("p", { class: "practice__sentence", lang: "fi" }, highlighted(parts)) : h(Word, { model });
  });

/** which meaning is asked, when the word has more than one, by a sentence of that sense */
export const SenseExample = ({ model }) =>
  h("p", { class: "practice__sense-example" }, () => {
    const parts = model.currentSenseExample();
    return parts && ["as in “", h("span", { lang: "fi" }, highlighted(parts)), "”"];
  });

/** "sense 2 of 2", for a sense without an example to say it */
export const senseLabel = (model) =>
  !model.currentSenseExample() &&
  model.currentSenseLabel() &&
  h("span", { class: "practice__sense" }, model.currentSenseLabel());

export const ipa = (model) =>
  model.current()?.ipa && h("span", { class: "practice__ipa" }, model.current().ipa);

export const pos = (model) => model.currentPos() && h("em", { class: "practice__pos" }, model.currentPos());

export const MainTranslation = ({ model }) =>
  h("p", { class: "practice__translation" }, () => {
    const translation = model.currentFirstTranslation();
    return translation && h(TranslationText, { translation });
  });

/** the grammar of the word; reactive like the other parts, so an edit of the running card shows at once */
export const Grammar = ({ model }) =>
  h("p", { class: "practice__grammar" }, () => {
    const parts = model.currentGrammar();
    return parts.length > 0 && h(GrammarLine, { parts });
  });

export const FormsButton = ({ model }) =>
  h(
    "button",
    { type: "button", class: "button button--quiet practice__forms", onClick: model.showForms },
    "Show forms",
  );

/** the other senses of the word, its examples and "Edit word" */
export const WordDetails = ({ model }) =>
  h(
    null,
    {},
    h("p", { class: "practice__other-senses" }, () => {
      const others = model.currentOtherSenses();
      return others.length > 0 && `Other senses: ${others.join(", ")}`;
    }),
    h("ul", { class: "practice__examples", lang: "fi" }, () =>
      model.currentExamples().map((sentence) => h("li", {}, sentence)),
    ),
    h(
      "button",
      { type: "button", class: "button button--outline practice__edit", onClick: model.editCurrent },
      "Edit word",
    ),
  );
