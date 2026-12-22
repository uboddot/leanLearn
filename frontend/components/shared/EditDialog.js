import { h } from "../../laf/index.js";
import { TagInput } from "./TagInput.js";
import { GrammarLine } from "./TranslationText.js";
import { linkCSS } from "./util.js";

linkCSS("EditDialog.css", import.meta.url);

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
        "div",
        { class: "edit-dialog__pos-row" },
        h(
          "label",
          {},
          "Part of speech",
          // the options are set before the select's value could be, so each option says if it is chosen
          h("select", { onChange: (e) => editor.pos.update(e.target.value) }, () =>
            editor
              .posOptions()
              .map(({ value, label }) => h("option", { value, selected: value === editor.pos.peek() }, label)),
          ),
        ),
        h(
          "button",
          {
            type: "button",
            class: "button button--outline edit-dialog__fill",
            disabled: () => !editor.canFill(),
            onClick: editor.fillFromDictionary,
          },
          () => (editor.filling.subscribe() ? "Looking up…" : "Fill from dictionary"),
        ),
      ),
      // pronunciation and grammar come only from the dictionary, so they are shown, not typed
      () =>
        editor.hasDictionaryInfo() &&
        h(
          "div",
          { class: "edit-dialog__dictionary" },
          h(
            "p",
            { class: "edit-dialog__grammar" },
            editor.ipa.peek() && h("span", { class: "edit-dialog__ipa" }, editor.ipa.peek()),
            editor.grammarParts().length > 0 && h(GrammarLine, { parts: editor.grammarParts() }),
          ),
          h(
            "button",
            {
              type: "button",
              class: "button button--quiet edit-dialog__clear",
              "aria-label": "Clear pronunciation and grammar",
              onClick: editor.clearDictionaryInfo,
            },
            "Clear",
          ),
        ),
      h(
        "fieldset",
        { class: "edit-dialog__list" },
        h("legend", {}, "Translations"),
        // re-renders only when a translation is added, removed or moved, not while typing
        () =>
          editor.translations.subscribe().map((translation, i) =>
            h(
              "div",
              { class: "edit-dialog__row" },
              h(
                "div",
                { class: "edit-dialog__translation" },
                h(
                  "div",
                  { class: "edit-dialog__field" },
                  h("input", {
                    "aria-label": i === 0 ? "Main translation" : `Translation ${i + 1}`,
                    value: translation.text,
                    onInput: (e) => translation.text.update(e.target.value),
                  }),
                  i === 0 && h("span", { class: "edit-dialog__main", "aria-hidden": "true" }, "main"),
                ),
                h("input", {
                  class: "edit-dialog__note",
                  "aria-label": `Note to translation ${i + 1}`,
                  placeholder: "Note (optional)",
                  maxLength: 255,
                  value: translation.note,
                  onInput: (e) => translation.note.update(e.target.value),
                }),
                editor.labelsOf(translation) &&
                  h(
                    "em",
                    { class: "edit-dialog__labels", title: "Usage labels from the dictionary" },
                    editor.labelsOf(translation),
                  ),
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "edit-dialog__icon",
                  "aria-label": `Move translation ${i + 1} up`,
                  disabled: () => !editor.canMoveTranslation(translation, -1),
                  onClick: () => editor.moveTranslation(translation, -1),
                },
                "↑",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "edit-dialog__icon",
                  "aria-label": `Move translation ${i + 1} down`,
                  disabled: () => !editor.canMoveTranslation(translation, 1),
                  onClick: () => editor.moveTranslation(translation, 1),
                },
                "↓",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "edit-dialog__icon edit-dialog__remove",
                  "aria-label": `Remove translation ${i + 1}`,
                  disabled: () => !editor.canRemoveTranslation(),
                  onClick: () => editor.removeTranslation(translation),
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
            disabled: () => !editor.canAddTranslation(),
            onClick: editor.addTranslation,
          },
          "+ Add translation",
        ),
      ),
      h(
        "fieldset",
        { class: "edit-dialog__list" },
        h("legend", {}, "Example sentences"),
        // re-renders only when a sentence is added or removed, not while typing
        () =>
          editor.examples.subscribe().map((example, i) =>
            h(
              "div",
              { class: "edit-dialog__row" },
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
                  class: "edit-dialog__icon edit-dialog__remove",
                  "aria-label": `Remove example sentence ${i + 1}`,
                  onClick: () => editor.removeExample(example),
                },
                "×",
              ),
            ),
          ),
        h(
          "div",
          { class: "edit-dialog__example-actions" },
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
          // only for saved words of users with AI features; it stays while the AI writes
          () =>
            (editor.canSuggest() || editor.suggesting.subscribe()) &&
            h(
              "button",
              {
                type: "button",
                class: "button button--quiet edit-dialog__suggest",
                disabled: () => !editor.canSuggest(),
                onClick: editor.suggestExample,
              },
              () => (editor.suggesting.subscribe() ? "Writing…" : "✨ Suggest with AI"),
            ),
        ),
        // the translation helps to check the suggestion before saving it
        () => {
          const suggested = editor.suggestion.subscribe();
          return (
            suggested?.translation &&
            h(
              "p",
              { class: "edit-dialog__suggestion" },
              "Suggested: “",
              h("span", { lang: "fi" }, suggested.sentence),
              "” means “",
              suggested.translation,
              "”",
            )
          );
        },
      ),
      h(TagInput, { model: editor.tags }),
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
