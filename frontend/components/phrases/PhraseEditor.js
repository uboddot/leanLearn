import { h } from "../../laf/index.js";
import {
  MAX_SPEAKER_LENGTH,
  MAX_TEXT_LENGTH,
  MAX_TITLE_LENGTH,
} from "../../models/PhraseListModel.js";
import { TagInput } from "../shared/TagInput.js";
import { linkCSS } from "../shared/util.js";

// the dialog, its inputs, icon buttons and actions look like the word editor's
linkCSS("../shared/EditDialog.css", import.meta.url);
linkCSS("PhraseEditor.css", import.meta.url);

/** an up, down or remove button of a line */
const iconButton = (label, ariaLabel, disabled, onClick, modifier = "") =>
  h(
    "button",
    { type: "button", class: `edit-dialog__icon ${modifier}`.trim(), "aria-label": ariaLabel, disabled, onClick },
    label,
  );

/** one line: its speaker in a scene, the text and its translation, and the buttons to move and remove it */
function Line({ draft, line, number, scene }) {
  return h(
    "li",
    { class: "phrase-editor__line" },
    h(
      "div",
      { class: "phrase-editor__fields" },
      scene &&
        h("input", {
          class: "phrase-editor__speaker",
          "aria-label": `Speaker of line ${number}`,
          placeholder: "Speaker",
          maxLength: MAX_SPEAKER_LENGTH,
          value: line.speaker,
          onInput: (e) => line.speaker.update(e.target.value),
        }),
      h("textarea", {
        rows: 2,
        lang: "fi",
        "aria-label": `Finnish, line ${number}`,
        placeholder: "Finnish",
        maxLength: MAX_TEXT_LENGTH,
        value: line.text,
        onInput: (e) => line.text.update(e.target.value),
      }),
      h("textarea", {
        rows: 2,
        "aria-label": `Translation, line ${number}`,
        placeholder: "Translation",
        maxLength: MAX_TEXT_LENGTH,
        value: line.translation,
        onInput: (e) => line.translation.update(e.target.value),
      }),
    ),
    // a single line has nothing to move or remove
    () =>
      draft.canRemoveLine() &&
      h(
        "div",
        { class: "phrase-editor__line-actions" },
        iconButton("↑", `Move line ${number} up`, () => !draft.canMoveLine(line, -1), () => draft.moveLine(line, -1)),
        iconButton("↓", `Move line ${number} down`, () => !draft.canMoveLine(line, 1), () => draft.moveLine(line, 1)),
        iconButton("×", `Remove line ${number}`, false, () => draft.removeLine(line), "edit-dialog__remove"),
      ),
  );
}

/**
 * modal to add or edit a phrase or a scene, for the draft of PhraseListModel.js; a scene also has a title
 * and a speaker per line. Escape, Cancel or the backdrop close it without saving.
 */
export function PhraseEditor({ draft }) {
  return h(
    "dialog",
    {
      class: "edit-dialog phrase-editor",
      "aria-labelledby": "phrase-editor-title",
      onClose: draft.close,
      // a click on the dialog itself, not its content, is a click on the backdrop
      onClick: (e) => e.target === e.currentTarget && draft.close(),
    },
    h(
      "form",
      {
        class: "edit-dialog__content",
        onSubmit: (e) => {
          e.preventDefault();
          draft.save();
        },
      },
      h("h2", { id: "phrase-editor-title", class: "edit-dialog__title" }, draft.heading),
      () => draft.error.subscribe() && h("p", { class: "edit-dialog__error" }, draft.error),
      () =>
        draft.isScene() &&
        h(
          "label",
          {},
          "Title",
          h("input", {
            maxLength: MAX_TITLE_LENGTH,
            placeholder: "e.g. At the café",
            value: draft.title,
            onInput: (e) => draft.title.update(e.target.value),
          }),
        ),
      h(
        "fieldset",
        { class: "edit-dialog__list" },
        h("legend", {}, () => (draft.isScene() ? "Lines" : "Phrase")),
        // re-renders only when a line is added, removed or moved, not while typing
        h("ol", { class: "phrase-editor__lines" }, () =>
          draft.lines
            .subscribe()
            .map((line, i) => h(Line, { draft, line, number: i + 1, scene: draft.scene.peek() })),
        ),
        h(
          "button",
          {
            type: "button",
            class: "button button--quiet edit-dialog__add",
            disabled: () => !draft.canAddLine(),
            onClick: draft.addLine,
          },
          "+ Add line",
        ),
      ),
      h(TagInput, { model: draft.tags }),
      h(
        "div",
        { class: "edit-dialog__actions" },
        h("button", { type: "button", class: "button button--outline", onClick: draft.close }, "Cancel"),
        h(
          "button",
          { type: "submit", class: "button button--accent", disabled: () => !draft.canSave() },
          () => (draft.isNew() ? "Add" : "Save"),
        ),
      ),
    ),
  );
}
