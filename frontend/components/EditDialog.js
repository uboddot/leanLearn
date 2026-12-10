import { h } from "../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("EditDialog.css");

/**
 * modal to add a word or change a saved one, for a word editor from WordEditModel.js;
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
      h("h2", { id: "edit-dialog-title", class: "edit-dialog__title" }, () =>
        editor.isNew() ? "Add word" : "Edit word",
      ),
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
        "fieldset",
        { class: "edit-dialog__examples" },
        h("legend", {}, "Example sentences"),
        // re-renders only when a sentence is added or removed, not while typing
        () =>
          editor.examples.subscribe().map((example, i) =>
            h(
              "div",
              { class: "edit-dialog__example" },
              h("textarea", {
                rows: 2,
                "aria-label": `Example sentence ${i + 1}`,
                value: example,
                onInput: (e) => example.update(e.target.value),
              }),
              h(
                "button",
                {
                  type: "button",
                  class: "edit-dialog__remove",
                  "aria-label": `Remove example sentence ${i + 1}`,
                  onClick: () => editor.removeExample(example),
                },
                "×",
              ),
            ),
          ),
        h(
          "button",
          {
            type: "button",
            class: "button button--quiet edit-dialog__add",
            disabled: () => !editor.canAddExample(),
            onClick: editor.addExample,
          },
          "+ Add example",
        ),
      ),
      h(
        "div",
        { class: "edit-dialog__actions" },
        h(
          "button",
          {
            type: "button",
            class: "button button--outline",
            onClick: editor.close,
          },
          "Cancel",
        ),
        h(
          "button",
          { type: "submit", class: "button button--accent", disabled: () => !editor.canSave() },
          () => (editor.isNew() ? "Add" : "Save"),
        ),
      ),
    ),
  );
}
