import { h } from "../../laf/index.js";
import { AuthContext, FeedbackInboxContext } from "../../contexts.js";
import { FILTERS, STATUSES } from "../../models/FeedbackInboxModel.js";
import { Logo } from "../shared/Logo.js";
import { focused, linkCSS, modal } from "../shared/util.js";
import { IssueDialog } from "./IssueDialog.js";

linkCSS("FeedbackInbox.css", import.meta.url);

const textButton = (label, onClick, disabled = false) =>
  h("button", { type: "button", class: "button button--quiet feedback-inbox__action", disabled, onClick }, label);

/** the linked issue, or the ways to get one */
function Issue({ model, feedback }) {
  if (feedback.issueNumber !== null) {
    return h(
      "div",
      { class: "feedback-inbox__issue" },
      h(
        "a",
        { href: feedback.issueUrl, target: "_blank", rel: "noopener", class: "feedback-inbox__link" },
        `GitHub issue #${feedback.issueNumber}`,
      ),
      textButton("Unlink", () => model.unlink(feedback), model.busy),
    );
  }
  return h("div", { class: "feedback-inbox__issue" }, () =>
    model.isLinking(feedback)
      ? h(
          "form",
          {
            class: "feedback-inbox__link-form",
            onSubmit: (e) => {
              e.preventDefault();
              model.link(feedback);
            },
          },
          focused(
            h("input", {
              class: "feedback-inbox__number",
              "aria-label": "Number of the GitHub issue",
              placeholder: "Issue number",
              inputMode: "numeric",
              value: model.linkNumber,
              onInput: (e) => model.linkNumber.update(e.target.value),
            }),
          ),
          h(
            "button",
            { type: "submit", class: "button button--outline", disabled: () => !model.canLink() },
            "Link",
          ),
          textButton("Cancel", model.stopLinking),
        )
      : [
          textButton("Create GitHub issue", () => model.draft.open(feedback), model.busy),
          textButton("Link existing issue", () => model.startLinking(feedback), model.busy),
        ],
  );
}

function Entry({ model, feedback }) {
  return h(
    "li",
    { class: "feedback-inbox__entry" },
    h(
      "div",
      { class: "feedback-inbox__meta" },
      h("span", { class: "feedback-inbox__type" }, model.typeLabel(feedback)),
      h("span", { class: "feedback-inbox__sender" }, model.senderLabel(feedback)),
      h("time", { dateTime: feedback.createdAt }, new Date(feedback.createdAt).toLocaleString()),
      h("span", {}, model.votesLabel(feedback)),
    ),
    h("p", { class: "feedback-inbox__message" }, feedback.message),
    h(Issue, { model, feedback }),
    h(
      "div",
      { class: "feedback-inbox__footer" },
      h(
        "label",
        { class: "feedback-inbox__status" },
        "Status",
        h(
          "select",
          { disabled: model.busy, onChange: (e) => model.setStatus(feedback, e.target.value) },
          STATUSES.map(({ value, label }) => h("option", { value, selected: value === feedback.status }, label)),
        ),
      ),
      () =>
        model.isConfirming(feedback)
          ? h(
              "div",
              { class: "feedback-inbox__confirm" },
              h("span", {}, "Delete for good?"),
              textButton("Delete", () => model.remove(feedback), model.busy),
              textButton("Cancel", model.cancelDelete),
            )
          : textButton("Delete", () => model.askDelete(feedback), model.busy),
    ),
  );
}

/** The admin's only page: all feedback with its status and GitHub issue, below an own header with Log out. */
export function FeedbackInbox() {
  const model = FeedbackInboxContext.use();
  const auth = AuthContext.use();

  return h(
    "div",
    { class: "feedback-inbox" },
    h(
      "header",
      { class: "feedback-inbox__header" },
      h(Logo),
      h("span", { class: "feedback-inbox__admin" }, () => auth.user.subscribe()?.username),
      h("button", { type: "button", class: "button button--outline", onClick: auth.logout }, "Log out"),
    ),
    h(
      "main",
      { class: "feedback-inbox__main" },
      h(
        "div",
        { class: "feedback-inbox__top" },
        h("h1", { class: "feedback-inbox__title" }, "Feedback"),
        textButton("Refresh", model.load, model.busy),
      ),
      h(
        "div",
        { class: "feedback-inbox__filters", role: "group", "aria-label": "Filter by status" },
        FILTERS.map(({ value, label }) =>
          h(
            "button",
            {
              type: "button",
              class: "feedback-inbox__filter",
              "aria-pressed": () => String(model.isFilter(value)),
              onClick: () => model.setFilter(value),
            },
            () => `${label} (${model.countOf(value)})`,
          ),
        ),
      ),
      () => model.error.subscribe() && h("p", { class: "feedback-inbox__error", role: "alert" }, model.error),
      () => model.emptyMessage() && h("p", { class: "feedback-inbox__empty" }, model.emptyMessage()),
      h("ul", { class: "feedback-inbox__list" }, () =>
        model.shown().map((feedback) => h(Entry, { model, feedback })),
      ),
    ),
    () => model.draft.editing.subscribe() && modal(h(IssueDialog, { draft: model.draft })),
  );
}
