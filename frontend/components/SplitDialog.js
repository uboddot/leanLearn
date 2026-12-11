import { h } from "../laf/index.js";
import { TranslationText } from "./TranslationText.js";
import { linkCSS } from "./util.js";

linkCSS("SplitDialog.css");

/**
 * modal to split a word into two senses, for a split model from SplitModel.js: the ticked translations
 * move to a new sense. Escape, Cancel or the backdrop close it without splitting.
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
          splitter.save();
        },
      },
      h(
        "h2",
        { id: "split-dialog-title", class: "split-dialog__title" },
        "Split ",
        h("span", { lang: "fi" }, voci.original),
      ),
      h(
        "p",
        { class: "split-dialog__hint" },
        "The ticked translations become a new sense, practised on its own. At least one stays.",
      ),
      () => splitter.error.subscribe() && h("p", { class: "split-dialog__error" }, splitter.error),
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
          () => (splitter.busy.subscribe() ? "Splitting…" : "Split"),
        ),
      ),
    ),
  );
}
