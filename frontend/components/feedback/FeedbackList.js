import { h } from "../../laf/index.js";
import { AuthContext, FeedbackListContext } from "../../contexts.js";
import { Icon } from "../shared/Icon.js";
import { linkCSS } from "../shared/util.js";

linkCSS("FeedbackList.css", import.meta.url);

function Entry({ model, feedback, username }) {
  return h(
    "li",
    { class: "feedback-list__entry" },
    h(
      "div",
      { class: "feedback-list__meta" },
      h("span", { class: "feedback-list__type" }, model.typeLabel(feedback)),
      h("span", {}, model.statusLabel(feedback)),
      // the server does not say who the others are
      feedback.mine
        ? h("span", { class: "feedback-list__sender" }, username)
        : h("span", { class: "feedback-list__sender feedback-list__sender--other" }, "Another user"),
      h("time", { dateTime: feedback.createdAt }, new Date(feedback.createdAt).toLocaleDateString()),
    ),
    h("p", { class: "feedback-list__message" }, feedback.message),
    h(
      "div",
      { class: "feedback-list__footer" },
      h(
        "button",
        {
          type: "button",
          class: "feedback-list__vote",
          "aria-pressed": () => String(model.hasVoted(feedback)),
          "aria-label": () => `Thumbs up, ${model.votesOf(feedback)} so far`,
          onClick: () => model.toggleVote(feedback),
        },
        h(Icon, { name: "thumbUp", class: "feedback-list__icon" }),
        () => model.votesOf(feedback),
      ),
      feedback.issueNumber !== null &&
        h(
          "a",
          { href: feedback.issueUrl, target: "_blank", rel: "noopener", class: "feedback-list__link" },
          `GitHub issue #${feedback.issueNumber}`,
        ),
    ),
  );
}

/** The feedback of all users, to follow and vote for; "Mine" leaves only the user's own. */
export function FeedbackList() {
  const model = FeedbackListContext.use();
  const auth = AuthContext.use();
  const filter = (label, active, onClick) =>
    h(
      "button",
      { type: "button", class: "feedback-list__filter", "aria-pressed": () => String(active()), onClick },
      label,
    );

  return h(
    "section",
    { class: "feedback-list", "aria-labelledby": "feedback-list-title" },
    h("h1", { id: "feedback-list-title", class: "feedback-list__title" }, "Feedback"),
    h(
      "div",
      { class: "feedback-list__filters", role: "group", "aria-label": "Filter" },
      filter(() => `All (${model.count()})`, () => !model.onlyMine.subscribe(), model.showAll),
      filter(() => `Mine (${model.mineCount()})`, () => model.onlyMine.subscribe(), model.showMine),
    ),
    () => model.error.subscribe() && h("p", { class: "feedback-list__error", role: "alert" }, model.error),
    () => model.emptyMessage() && h("p", { class: "feedback-list__empty" }, model.emptyMessage()),
    h("ul", { class: "feedback-list__entries" }, () =>
      model.shown().map((feedback) => h(Entry, { model, feedback, username: auth.user.peek()?.username })),
    ),
  );
}
