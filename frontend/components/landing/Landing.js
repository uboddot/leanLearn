import { h } from "../../laf/index.js";
import { FeedbackContext } from "../../contexts.js";
import { AuthForm, LOGIN_FIELD_ID } from "./AuthForm.js";
import { Logo } from "../shared/Logo.js";
import { linkCSS } from "../shared/util.js";

linkCSS("Landing.css", import.meta.url);

const STEPS = [
  { title: "Look up", text: "Search the dictionary for any word." },
  { title: "Save", text: "Keep it in your list, forms and all." },
  { title: "Practice", text: "Move it from Unknown to Well practiced." },
];

/** forms of the sample word, as the forms dialog would show them */
const SAMPLE_FORMS = ["kirjan", "kirjaa", "kirjassa", "kirjat"];

/** the "Log in" link in the header moves the focus into the login form */
const focusLogin = () => document.getElementById(LOGIN_FIELD_ID)?.focus();

/** The page for visitors who are not logged in: what the app does, and the login form. */
export function Landing() {
  const feedback = FeedbackContext.use();

  return h(
    "div",
    { class: "landing" },
    h(
      "header",
      { class: "landing__header" },
      h(Logo),
      h(
        "div",
        { class: "landing__actions" },
        h("button", { type: "button", class: "button button--quiet", onClick: feedback.show }, "Send feedback"),
        h("button", { type: "button", class: "button button--quiet", onClick: focusLogin }, "Log in"),
      ),
    ),
    h(
      "main",
      { class: "landing__main" },
      h(
        "div",
        { class: "landing__intro" },
        h("p", { class: "landing__eyebrow" }, "Vocabulary trainer"),
        h("h1", { class: "landing__title" }, "Learn the words you actually meet."),
        h(
          "p",
          { class: "landing__text" },
          "Look up a word, save it with its translation, and practice it level by level until it sticks. ",
          "Declensions and conjugations included.",
        ),
      ),
      h(AuthForm),
      h(
        "ol",
        { class: "landing__steps" },
        STEPS.map(({ title, text }, i) =>
          h(
            "li",
            { class: "landing__step" },
            h("span", { class: "landing__step-number", "aria-hidden": "true" }, i + 1),
            h("span", {}, h("strong", {}, title), h("span", { class: "landing__step-text" }, text)),
          ),
        ),
      ),
      h(
        "figure",
        { class: "landing__sample" },
        h("figcaption", { class: "visually-hidden" }, "Example of a saved word"),
        h(
          "div",
          { class: "landing__sample-word" },
          h("span", { class: "landing__sample-lemma", lang: "fi" }, "kirja"),
          h("span", { class: "landing__sample-meaning" }, "book · noun"),
        ),
        h(
          "ul",
          { class: "landing__sample-forms", lang: "fi" },
          SAMPLE_FORMS.map((form) => h("li", {}, form)),
        ),
        h("span", { class: "landing__sample-level" }, "Learning"),
      ),
    ),
  );
}
