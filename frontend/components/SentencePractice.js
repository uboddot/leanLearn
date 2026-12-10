import { h } from "../laf/index.js";
import { SentenceContext } from "../contexts.js";
import { LEVELS } from "../models/PracticeModel.js";
import { linkCSS } from "./util.js";

linkCSS("SentencePractice.css");

function LevelToggles({ model }) {
  return h(
    "div",
    { class: "sentence__levels", role: "group", "aria-label": "Use words from these levels" },
    h("span", {}, "Words from"),
    LEVELS.map(({ level, label }) =>
      h(
        "button",
        {
          type: "button",
          class: "sentence__level",
          title: label,
          "aria-pressed": () => String(model.isSelected(level)),
          onClick: () => model.toggleLevel(level),
        },
        h("span", { class: "level-badge", "data-level": level }, level),
      ),
    ),
  );
}

/** The entry on the level choice; only shown to users with AI features. */
export function SentenceStart() {
  const model = SentenceContext.use();
  return h(
    "div",
    { class: "sentence__entry" },
    () =>
      model.available() &&
      h(
        "button",
        { type: "button", class: "sentence__start", onClick: model.start },
        h("span", {}, "Practice with sentences"),
        h("small", {}, "AI writes sentences from your words"),
      ),
  );
}

export function SentencePractice() {
  const model = SentenceContext.use();
  const current = () => model.sentence.subscribe();

  return h(
    "div",
    { class: "practice__card sentence" },
    h(LevelToggles, { model }),
    () => model.error.subscribe() && h("p", { class: "practice__error" }, model.error),
    () =>
      model.loading.subscribe()
        ? h("p", { class: "sentence__loading" }, "Writing a sentence…")
        : current() && h("p", { class: "sentence__text" }, current().sentence),
    () => {
      if (!current() || model.loading.subscribe()) return null;
      return model.revealed.subscribe()
        ? [
            h("p", { class: "practice__translation" }, current().translation),
            current().words.length > 0 &&
              h("p", { class: "sentence__words" }, `Your words: ${current().words.join(", ")}`),
          ]
        : h("button", { type: "button", class: "practice__reveal", onClick: model.reveal }, "Show translation");
    },
    h(
      "button",
      { type: "button", class: "sentence__next", disabled: () => !model.canGenerate(), onClick: model.next },
      "Next sentence",
    ),
    h("button", { type: "button", class: "practice__back", onClick: model.close }, "Stop"),
  );
}
