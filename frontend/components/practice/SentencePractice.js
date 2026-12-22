import { h } from "../../laf/index.js";
import { SentenceContext } from "../../contexts.js";
import { LEVELS } from "../../models/PracticeModel.js";
import { Icon } from "../shared/Icon.js";
import { linkCSS } from "../shared/util.js";

linkCSS("SentencePractice.css", import.meta.url);

function LevelToggles({ model }) {
  return h(
    "div",
    { class: "sentence__levels", role: "group", "aria-label": "Use words from these levels" },
    h("span", { class: "sentence__levels-label" }, "Words from"),
    LEVELS.map(({ level, label }) =>
      h(
        "button",
        {
          type: "button",
          class: "sentence__level",
          title: label,
          "aria-label": `Level ${level}, ${label}`,
          "aria-pressed": () => String(model.isSelected(level)),
          onClick: () => model.toggleLevel(level),
        },
        h("span", { class: "sentence__level-number" }, level),
        // on a phone only the number shows; the title still names the level
        h("span", { class: "sentence__level-name" }, label),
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
        h(Icon, { name: "sentences", class: "sentence__start-icon" }),
        h(
          "span",
          { class: "sentence__start-text" },
          h("span", { class: "sentence__start-title" }, "Practice with sentences"),
          h("small", {}, "AI writes sentences from your words"),
        ),
        h("span", { class: "sentence__start-action" }, "Start"),
      ),
  );
}

export function SentencePractice() {
  const model = SentenceContext.use();
  const current = () => model.sentence.subscribe();

  return h(
    "div",
    { class: "sentence" },
    h(
      "div",
      { class: "sentence__head" },
      h("h2", { class: "sentence__title" }, "Sentences"),
      h("button", { type: "button", class: "button button--outline", onClick: model.close }, "Stop"),
    ),
    h(LevelToggles, { model }),
    () => model.error.subscribe() && h("p", { class: "practice__error" }, model.error),
    h(
      "div",
      { class: "practice__card sentence__card" },
      () =>
        model.loading.subscribe()
          ? h("p", { class: "sentence__loading", role: "status" }, "Writing a sentence…")
          : current() && h("p", { class: "sentence__text", lang: "fi" }, current().sentence),
      () => {
        if (!current() || model.loading.subscribe()) return null;
        return model.revealed.subscribe()
          ? [
              h("p", { class: "sentence__translation" }, current().translation),
              current().words.length > 0 &&
                h("p", { class: "sentence__words" }, `Your words: ${current().words.join(", ")}`),
              h(
                "div",
                { class: "sentence__save" },
                h(
                  "button",
                  {
                    type: "button",
                    class: "button button--outline",
                    disabled: () => !model.canSave(),
                    onClick: model.saveAsPhrase,
                  },
                  () => (model.saving.subscribe() ? "Saving…" : "Save as phrase"),
                ),
                h("p", { class: "sentence__saved", role: "status" }, () =>
                  model.saved.subscribe() ? "Saved to your phrases." : "",
                ),
              ),
            ]
          : h(
              "button",
              { type: "button", class: "button button--accent practice__reveal", onClick: model.reveal },
              "Show translation",
            );
      },
    ),
    h(
      "button",
      {
        type: "button",
        class: "button sentence__next",
        disabled: () => !model.canGenerate(),
        onClick: model.next,
      },
      "Next sentence",
    ),
  );
}
