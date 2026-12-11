import { h } from "../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("ExampleDraftField.css");

/**
 * the input of one example sentence, for a draft from ExampleDraftModel.js, with "✨ Suggest" for users
 * with AI features and the translation of a suggestion to check it
 * @param {{draft: object, label: string}} props label names the input for screen readers
 */
export function ExampleDraftField({ draft, label }) {
  return h(
    "div",
    { class: "example-draft" },
    h(
      "div",
      { class: "example-draft__row" },
      h("input", {
        class: "example-draft__input",
        lang: "fi",
        "aria-label": label,
        placeholder: "An example sentence",
        maxLength: 500,
        value: draft.sentence,
        onInput: (e) => draft.sentence.update(e.target.value),
      }),
      draft.showsSuggest() &&
        h(
          "button",
          {
            type: "button",
            class: "example-draft__suggest",
            disabled: () => !draft.canSuggest(),
            onClick: draft.suggest,
          },
          () => (draft.suggesting.subscribe() ? "Writing…" : "✨ Suggest"),
        ),
    ),
    () => {
      const suggested = draft.suggestion.subscribe();
      return (
        suggested?.translation &&
        h("p", { class: "example-draft__translation" }, `AI suggestion, meaning “${suggested.translation}”`)
      );
    },
    () => draft.error.subscribe() && h("p", { class: "example-draft__error" }, draft.error),
  );
}
