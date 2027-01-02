import { h } from "../../laf/index.js";
import { FeedbackContext } from "../../contexts.js";
import { FEEDBACK_TYPES, MAX_CONTACT_LENGTH, MAX_MESSAGE_LENGTH } from "../../models/FeedbackModel.js";
import { linkCSS } from "./util.js";

// the dialog, its inputs and actions look like the word editor's
linkCSS("EditDialog.css", import.meta.url);
linkCSS("FeedbackDialog.css", import.meta.url);

function FeedbackForm({ model }) {
  return h(
    "form",
    {
      class: "edit-dialog__content",
      onSubmit: (e) => {
        e.preventDefault();
        model.send();
      },
    },
    h("h2", { id: "feedback-dialog-title", class: "edit-dialog__title" }, "Send feedback"),
    () => model.error.subscribe() && h("p", { class: "edit-dialog__error", role: "alert" }, model.error),
    h(
      "label",
      {},
      "What is it about?",
      h(
        "select",
        { onChange: (e) => model.type.update(e.target.value) },
        FEEDBACK_TYPES.map(({ value, label }) => h("option", { value, selected: value === model.type.peek() }, label)),
      ),
    ),
    h(
      "label",
      {},
      "Message",
      h("textarea", {
        rows: 6,
        required: true,
        maxLength: MAX_MESSAGE_LENGTH,
        placeholder: "For a bug: what did you do, and what happened?",
        value: model.message,
        onInput: (e) => model.message.update(e.target.value),
      }),
    ),
    () =>
      model.asksContact() &&
      h(
        "label",
        {},
        "Contact (optional)",
        h("input", {
          maxLength: MAX_CONTACT_LENGTH,
          autocomplete: "email",
          placeholder: "e.g. your email, if you want a reply",
          value: model.contact,
          onInput: (e) => model.contact.update(e.target.value),
        }),
      ),
    h(
      "p",
      { class: "feedback-dialog__note" },
      () =>
        `${model.asksContact() ? "Your contact" : "Your username"} is only shown to the admin. ` +
        "Your message may be used in a public GitHub issue.",
    ),
    h(
      "div",
      { class: "edit-dialog__actions" },
      h("button", { type: "button", class: "button button--outline", onClick: model.close }, "Cancel"),
      h("button", { type: "submit", class: "button button--accent", disabled: () => !model.canSend() }, () =>
        model.busy.subscribe() ? "Sending…" : "Send",
      ),
    ),
  );
}

function ThankYou({ model }) {
  return h(
    "div",
    { class: "edit-dialog__content" },
    h("h2", { id: "feedback-dialog-title", class: "edit-dialog__title" }, "Thank you!"),
    h("p", { class: "feedback-dialog__thanks", role: "status" }, "Your feedback has been sent."),
    h(
      "div",
      { class: "edit-dialog__actions" },
      h("button", { type: "button", class: "button button--accent", onClick: model.close }, "Close"),
    ),
  );
}

/** modal to send feedback, for visitors and users; Escape, Cancel or the backdrop close it */
export function FeedbackDialog() {
  const model = FeedbackContext.use();

  return h(
    "dialog",
    {
      class: "edit-dialog",
      "aria-labelledby": "feedback-dialog-title",
      onClose: model.close,
      // a click on the dialog itself, not its content, is a click on the backdrop
      onClick: (e) => e.target === e.currentTarget && model.close(),
    },
    () => (model.sent.subscribe() ? h(ThankYou, { model }) : h(FeedbackForm, { model })),
  );
}
