import { h } from "../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("PracticeAnswers.css");

// the model says which answers a card has, from worst to best; on a phone they stack the other way round,
// so "Knew it" comes first
const ANSWERS = {
  REDO: { label: "Redo", hint: "didn't know, comes again" },
  RESET: { label: "Bump down", hint: "back to level 1" },
  STAY: { label: "Leave as is", hint: "roughly, level stays" },
  KNOWN: { label: "Knew it", hint: "next level" },
};

/** the answers under a revealed card, word or phrase */
export function PracticeAnswers({ model }) {
  return h("div", { class: "practice__answers" }, () =>
    model.answers().map((result) =>
      h(
        "button",
        {
          type: "button",
          class: `practice__answer practice__answer--${result.toLowerCase()}`,
          disabled: model.busy,
          onClick: () => model.answer(result),
        },
        h("span", {}, ANSWERS[result].label),
        h("small", {}, ANSWERS[result].hint),
      ),
    ),
  );
}
