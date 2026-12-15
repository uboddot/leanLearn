import { h } from "../laf/index.js";
import { PracticeAnswers } from "./PracticeAnswers.js";
import { linkCSS } from "./util.js";

linkCSS("PhraseCard.css");

/**
 * The practice card of a phrase or scene: its Finnish lines, with the speakers of a scene; "Show translation"
 * reveals the translation under every line, then the answers follow.
 */
export function PhraseCard({ model }) {
  return h(
    "div",
    {
      class: () => `practice__card practice-phrase${model.currentIsScene() ? " practice-phrase--scene" : ""}`,
    },
    h("p", { class: "practice-phrase__title" }, () => model.currentPhrase()?.title ?? ""),
    h("ol", { class: "practice-phrase__lines" }, () =>
      model.currentLines().map((line) =>
        h(
          "li",
          { class: "practice-phrase__line" },
          line.speaker && h("span", { class: "practice-phrase__speaker" }, line.speaker),
          h("p", { class: "practice-phrase__text", lang: "fi" }, line.text),
          h("p", { class: "practice-phrase__translation" }, () => model.revealed.subscribe() && line.translation),
        ),
      ),
    ),
    () =>
      model.revealed.subscribe()
        ? h(PracticeAnswers, { model })
        : h(
            "button",
            { type: "button", class: "button button--accent practice__reveal", onClick: model.reveal },
            "Show translation",
          ),
  );
}
