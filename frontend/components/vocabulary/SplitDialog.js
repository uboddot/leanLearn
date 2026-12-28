import { h } from "../../laf/index.js";
import { ExampleDraftField } from "./ExampleDraftField.js";
import { TranslationText } from "../shared/TranslationText.js";
import { linkCSS } from "../shared/util.js";

linkCSS("SplitDialog.css", import.meta.url);

/** step 1: tick the translations that move to a new sense */
function ChooseStep({ splitter }) {
  return [
    h(
      "p",
      { class: "split-dialog__hint" },
      "The ticked translations become a new sense, practised on its own. At least one stays.",
    ),
    // a reactive child must sit directly in an element, not in this array
    h("p", { class: "split-dialog__error" }, () => splitter.error.subscribe() ?? ""),
    h(
      "fieldset",
      { class: "split-dialog__list" },
      h("legend", {}, "Move to a new sense"),
      splitter.translations().map((translation, position) =>
        h(
          "label",
          { class: "split-dialog__option" },
          h("input", {
            type: "checkbox",
            checked: () => splitter.isChosen(position),
            onChange: () => splitter.toggle(position),
          }),
          h(TranslationText, { translation }),
        ),
      ),
    ),
    h(
      "div",
      { class: "split-dialog__actions" },
      h("button", { type: "button", class: "button button--outline", onClick: splitter.close }, "Cancel"),
      h(
        "button",
        { type: "submit", class: "button button--accent", disabled: () => !splitter.canSplit() },
        () => (splitter.busy.subscribe() ? "Splitting…" : "Next"),
      ),
    ),
  ];
}

/** step 2, after the split: an example sentence for each of the two senses, or skip */
function ExamplesStep({ splitter }) {
  return [
    h(
      "p",
      { class: "split-dialog__hint" },
      "Split. Add an example sentence to each sense, so practice can tell them apart.",
    ),
    h(
      "ol",
      { class: "split-dialog__senses" },
      splitter.drafts.peek().map((draft, i) =>
        h(
          "li",
          { class: "split-dialog__sense" },
          h("p", { class: "split-dialog__meaning" }, `“${draft.meaning}”`),
          draft.existing && h("p", { class: "split-dialog__existing", lang: "fi" }, draft.existing),
          h(ExampleDraftField, {
            draft,
            label: `Example sentence for sense ${i + 1}, ${draft.meaning}`,
            focus: i === 0,
          }),
        ),
      ),
    ),
    h(
      "div",
      { class: "split-dialog__actions" },
      h("button", { type: "button", class: "button button--outline", onClick: splitter.close }, "Skip"),
      h(
        "button",
        { type: "submit", class: "button button--accent", disabled: () => !splitter.canSaveExamples() },
        () => (splitter.busy.subscribe() ? "Saving…" : "Save"),
      ),
    ),
  ];
}

/**
 * modal to split a word into two senses, for a split model from SplitModel.js: first the ticked
 * translations move to a new sense, then each sense can get an example sentence. Escape or the backdrop
 * close it.
 */
export function SplitDialog({ splitter }) {
  const voci = splitter.editing.peek();
  return h(
    "dialog",
    {
      class: "split-dialog",
      "aria-labelledby": "split-dialog-title",
      onClose: splitter.close,
      // a click on the dialog itself, not its content, is a click on the backdrop
      onClick: (e) => e.target === e.currentTarget && splitter.close(),
    },
    h(
      "form",
      {
        class: "split-dialog__content",
        onSubmit: (e) => {
          e.preventDefault();
          if (splitter.isChoosing()) splitter.next();
          else splitter.saveExamples();
        },
      },
      h("h2", { id: "split-dialog-title", class: "split-dialog__title" }, () => [
        splitter.isChoosing() ? "Split " : "Example sentences for ",
        h("span", { lang: "fi" }, voci.original),
      ]),
      // the steps are reactive children of the form, so each one sits directly in it
      () => (splitter.isChoosing() ? ChooseStep({ splitter }) : ExamplesStep({ splitter })),
    ),
  );
}
