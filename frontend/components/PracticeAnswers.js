import { h } from "../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("PracticeAnswers.css");

// on a phone they stack the other way round, so "Knew it" comes first
const ANSWERS = [
  { result: "RESET", label: "Didn't know", hint: "back to level 1" },
  { result: "STAY", label: "Almost", hint: "level stays" },
  { result: "KNOWN", label: "Knew it", hint: "next level" },
];

/** the answers under a revealed card, word or phrase */
export function PracticeAnswers({ model }) {
  return h(
    "div",
    { class: "practice__answers" },
    ANSWERS.map(({ result, label, hint }) =>
      h(
        "button",
        {
          type: "button",
          class: `practice__answer practice__answer--${result.toLowerCase()}`,
          disabled: model.busy,
          onClick: () => model.answer(result),
        },
        h("span", {}, label),
        h("small", {}, hint),
      ),
    ),
  );
}
