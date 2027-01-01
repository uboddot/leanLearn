import { h } from "../../laf/index.js";
import { ANSWER_KEYS } from "../../models/PracticeModel.js";
import { linkCSS } from "../shared/util.js";

linkCSS("PracticeAnswers.css", import.meta.url);

// the model says which answers a card has, from worst to best; on a phone they stack the other way round,
// so "Knew it" comes first
export const ANSWERS = {
  REDO: { label: "Redo", hint: "didn't know, comes again" },
  RESET: { label: "Bump down", hint: "back to level 1" },
  STAY: { label: "Leave as is", hint: "roughly, level stays" },
  KNOWN: { label: "Knew it", hint: "next level" },
  // instead of the ones above but Redo, when the level progression is off
  DONE: { label: "Done", hint: "not again this session" },
};

const KEY_SYMBOLS = { ArrowLeft: "←", ArrowDown: "↓", ArrowRight: "→" };

/** the key that does what its button does, shown while the pointer is on the button */
const KeyHint = ({ text }) => h("kbd", { class: "practice__key", "aria-hidden": "true" }, text);

/** "Show translation", or "Show Finnish" on a card that asks for it, under an unrevealed card; any key does the same */
export function RevealButton({ model }) {
  return h(
    "button",
    { type: "button", class: "button button--accent practice__reveal", onClick: model.reveal },
    () => (model.asksFinnish() ? "Show Finnish" : "Show translation"),
    h(KeyHint, { text: "any key" }),
  );
}

/** the answers under a revealed card, word or phrase */
export function PracticeAnswers({ model }) {
  return h("div", { class: "practice__answers" }, () =>
    model.answers().map((result) =>
      h(
        "button",
        {
          type: "button",
          // a key chose this answer: its border shows it until the answer is given
          class: () =>
            `practice__answer practice__answer--${result.toLowerCase()}` +
            (model.pressed.subscribe() === result ? " practice__answer--pressed" : ""),
          disabled: model.busy,
          onClick: () => model.answer(result),
        },
        h("span", {}, ANSWERS[result].label),
        h("small", {}, ANSWERS[result].hint),
        ANSWER_KEYS[result] && h(KeyHint, { text: KEY_SYMBOLS[ANSWER_KEYS[result]] }),
      ),
    ),
  );
}
