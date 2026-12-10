import { h } from "../laf/index.js";
import { PracticeContext, SentenceContext } from "../contexts.js";
import { LEVELS } from "../models/PracticeModel.js";
import { EditDialog } from "./EditDialog.js";
import { FormsDialog } from "./FormsDialog.js";
import { SentencePractice, SentenceStart } from "./SentencePractice.js";
import { linkCSS, modal } from "./util.js";

linkCSS("Practice.css");

const ANSWERS = [
  { result: "RESET", label: "Didn't know", hint: "back to level 1" },
  { result: "STAY", label: "Almost", hint: "level stays" },
  { result: "KNOWN", label: "Knew it", hint: "next level" },
];

const PROMPTS = [
  { mode: "word", label: "Word" },
  { mode: "sentence", label: "Sentence" },
];

function ChooseLevel({ model }) {
  return h(
    "div",
    { class: "practice__levels" },
    h("p", {}, "Which level do you want to practice?"),
    LEVELS.map(({ level, label }) =>
      h(
        "button",
        {
          type: "button",
          class: "practice__level",
          disabled: () => model.countAt(level) === 0,
          onClick: () => model.start(level),
        },
        h("span", { class: "level-badge", "data-level": level }, level),
        h("span", {}, label),
        h("span", { class: "practice__count" }, () => `${model.countAt(level)} words`),
      ),
    ),
    h(SentenceStart),
  );
}

function Card({ model }) {
  return h(
    "div",
    { class: "practice__card" },
    h(
      "div",
      { class: "practice__head" },
      h(
        "div",
        { class: "practice__prompt", role: "group", "aria-label": "Show on the card" },
        PROMPTS.map(({ mode, label }) =>
          h(
            "button",
            {
              type: "button",
              class: "practice__toggle",
              "aria-pressed": () => String(model.prompt.subscribe() === mode),
              onClick: () => model.setPrompt(mode),
            },
            label,
          ),
        ),
      ),
      h("p", { class: "practice__progress" }, model.progress),
    ),
    () => {
      const parts = model.cardSentence();
      return parts
        ? h(
            "p",
            { class: "practice__sentence" },
            parts.map(({ text, bold }) => (bold ? h("strong", {}, text) : text)),
          )
        : h("p", { class: "practice__word" }, model.current()?.original);
    },
    () =>
      model.noSentence() &&
      h("p", { class: "practice__hint" }, "No example sentence yet, add one with Edit word."),
    h(
      "button",
      { type: "button", class: "practice__forms", onClick: model.showForms },
      "Show forms",
    ),
    () =>
      model.revealed.subscribe()
        ? [
            h("p", { class: "practice__translation" }, () => model.current()?.translation),
            // a reactive child must sit directly in an element, not inside this array
            h("ul", { class: "practice__examples" }, () =>
              model.currentExamples().map((sentence) => h("li", {}, sentence)),
            ),
            h(
              "button",
              { type: "button", class: "practice__edit", onClick: model.editCurrent },
              "Edit word",
            ),
            h(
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
                  label,
                  h("small", {}, hint),
                ),
              ),
            ),
          ]
        : h("button", { type: "button", class: "practice__reveal", onClick: model.reveal }, "Show translation"),
    h("button", { type: "button", class: "practice__back", onClick: model.back }, "Stop"),
  );
}

function Summary({ model }) {
  const r = () => model.results.subscribe();
  return h(
    "div",
    { class: "practice__summary" },
    h("p", {}, "Done with level ", model.level, "!"),
    h(
      "ul",
      {},
      h("li", {}, () => `Knew it: ${r().KNOWN}`),
      h("li", {}, () => `Almost: ${r().STAY}`),
      h("li", {}, () => `Didn't know: ${r().RESET}`),
    ),
    h("button", { type: "button", class: "practice__reveal", onClick: model.back }, "Practice again"),
  );
}

export function Practice() {
  const model = PracticeContext.use();
  const sentences = SentenceContext.use();

  const views = { choose: ChooseLevel, practice: Card, done: Summary };

  return h(
    "section",
    { class: "practice" },
    h("h1", {}, "Practice"),
    () => model.error.subscribe() && h("p", { class: "practice__error" }, model.error),
    () => (sentences.open.subscribe() ? h(SentencePractice) : h(views[model.phase()], { model })),
    () => {
      const shown = model.shownForms();
      return shown && modal(h(FormsDialog, { ...shown, onClose: model.closeForms }));
    },
    () => model.edit.editing.subscribe() && modal(h(EditDialog, { editor: model.edit })),
  );
}
