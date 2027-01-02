import { h } from "../../laf/index.js";
import { MAX_ISSUE_BODY_LENGTH, MAX_ISSUE_TITLE_LENGTH } from "../../models/FeedbackInboxModel.js";
import { linkCSS } from "../shared/util.js";

// the dialog, its inputs and actions look like the word editor's
linkCSS("../shared/EditDialog.css", import.meta.url);

/** modal to create a GitHub issue, for the draft of FeedbackInboxModel.js */
export function IssueDialog({ draft }) {
  return h(
    "dialog",
    {
      class: "edit-dialog",
      "aria-labelledby": "issue-dialog-title",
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
          draft.create();
        },
      },
      h("h2", { id: "issue-dialog-title", class: "edit-dialog__title" }, "Create GitHub issue"),
      h(
        "p",
        { class: "feedback-inbox__warning" },
        "The repository is public: everyone can read this. Remove names and other personal data.",
      ),
      () => draft.error.subscribe() && h("p", { class: "edit-dialog__error", role: "alert" }, draft.error),
      h(
        "label",
        {},
        "Title",
        h("input", {
          required: true,
          maxLength: MAX_ISSUE_TITLE_LENGTH,
          value: draft.title,
          onInput: (e) => draft.title.update(e.target.value),
        }),
      ),
      h(
        "label",
        {},
        "Text",
        h("textarea", {
          rows: 10,
          maxLength: MAX_ISSUE_BODY_LENGTH,
          value: draft.body,
          onInput: (e) => draft.body.update(e.target.value),
        }),
      ),
      h(
        "div",
        { class: "edit-dialog__actions" },
        h("button", { type: "button", class: "button button--outline", onClick: draft.close }, "Cancel"),
        h(
          "button",
          { type: "submit", class: "button button--accent", disabled: () => !draft.canCreate() },
          "Create public issue",
        ),
      ),
    ),
  );
}
