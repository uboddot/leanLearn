import { h } from "../../laf/index.js";
import { PracticeAnswers, RevealButton } from "./PracticeAnswers.js";
import { linkCSS } from "../shared/util.js";

linkCSS("PhraseCard.css", import.meta.url);

/**
 * The practice card of a phrase or scene: its Finnish lines, with the speakers of a scene; "Show translation"
 * reveals the translation under every line, then the answers follow. A card that asks for the Finnish shows the
 * translations and reveals the Finnish under them. A swiped card, in focus mode, has no buttons.
 */
export function PhraseCard({ model, swiped = false }) {
  return h(
    "div",
    {
      class: () => `practice__card practice-phrase${model.currentIsScene() ? " practice-phrase--scene" : ""}`,
    },
    h("p", { class: "practice-phrase__title" }, () => model.currentPhrase()?.title ?? ""),
    h("ol", { class: "practice-phrase__lines" }, () =>
      model.currentLines().map((line) => {
        const finnish = { text: line.text, lang: "fi" };
        const translation = { text: line.translation, lang: "en" };
        const [shown, asked] = model.asksFinnish() ? [translation, finnish] : [finnish, translation];
        return h(
          "li",
          { class: "practice-phrase__line" },
          line.speaker && h("span", { class: "practice-phrase__speaker" }, line.speaker),
          h("p", { class: "practice-phrase__shown", lang: shown.lang }, shown.text),
          h("p", { class: "practice-phrase__asked", lang: asked.lang }, () => model.revealed.subscribe() && asked.text),
        );
      }),
    ),
    () => !swiped && (model.revealed.subscribe() ? h(PracticeAnswers, { model }) : h(RevealButton, { model })),
  );
}
