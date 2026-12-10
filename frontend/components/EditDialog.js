import { h } from "../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("EditDialog.css");

/**
 * modal to change the word and translation of a saved word, for a word editor from WordEditModel.js;
 * Escape, Cancel or the backdrop close it without saving
 */
export function EditDialog({ editor }) {
  return h(
    "dialog",
    {
      class: "edit-dialog",
      "aria-labelledby": "edit-dialog-title",
      onClose: editor.close,
      // a click on the dialog itself, not its content, is a click on the backdrop
      onClick: (e) => e.target === e.currentTarget && editor.close(),
    },
    h(
      "form",
      {
        class: "edit-dialog__content",
        onSubmit: (e) => {
          e.preventDefault();
          editor.save();
        },
      },
      h("h2", { id: "edit-dialog-title", class: "edit-dialog__title" }, "Edit word"),
      () => editor.error.subscribe() && h("p", { class: "edit-dialog__error" }, editor.error),
      h(
        "label",
        {},
        "Word",
        h("input", {
          value: editor.original,
          onInput: (e) => editor.original.update(e.target.value),
        }),
      ),
      h(
        "label",
        {},
        "Translation",
        h("input", {
          value: editor.translation,
          onInput: (e) => editor.translation.update(e.target.value),
        }),
      ),
      h(
        "div",
        { class: "edit-dialog__actions" },
        h(
          "button",
          {
            type: "button",
            class: "edit-dialog__button edit-dialog__button--cancel",
            onClick: editor.close,
          },
          "Cancel",
        ),
        h(
          "button",
          { type: "submit", class: "edit-dialog__button", disabled: () => !editor.canSave() },
          "Save",
        ),
      ),
    ),
  );
}
