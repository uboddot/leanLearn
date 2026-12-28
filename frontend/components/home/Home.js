import { h } from "../../laf/index.js";
import { HomeContext } from "../../contexts.js";
import { LEVELS } from "../../models/PracticeModel.js";
import { Icon } from "../shared/Icon.js";
import { SearchBar } from "../search/SearchBar.js";
import { linkCSS } from "../shared/util.js";

linkCSS("Home.css", import.meta.url);

function LevelTile({ model, level, label }) {
  return h(
    "li",
    { class: "home__level" },
    h(
      "div",
      { class: "home__level-head" },
      h("span", { class: "home__level-name" }, label),
      h("span", { class: "level-badge", "data-level": level }, level),
    ),
    h("span", { class: "home__level-count" }, () => model.countAt(level)),
    h(
      "button",
      {
        type: "button",
        // the first level is where practice starts, so its button stands out
        class: level === 1 ? "button button--accent" : "button button--outline",
        "aria-label": `Practice ${label}`,
        disabled: () => !model.canPractice(level),
        onClick: () => model.practiceLevel(level),
      },
      "Practice",
    ),
  );
}

function AddWord({ model }) {
  return h(
    "form",
    {
      class: "home__add",
      "aria-labelledby": "home-add-title",
      onSubmit: (e) => {
        e.preventDefault();
        model.add();
      },
    },
    h("h2", { id: "home-add-title", class: "home__heading" }, "Add a word"),
    h(
      "label",
      { class: "home__field" },
      "Word",
      h("input", {
        lang: "fi",
        value: model.original,
        onInput: (e) => model.original.update(e.target.value),
      }),
    ),
    h(
      "label",
      { class: "home__field" },
      "Translation",
      h("input", {
        value: model.translation,
        onInput: (e) => model.translation.update(e.target.value),
      }),
    ),
    () => model.error.subscribe() && h("p", { class: "home__error" }, model.error),
    h("button", { type: "submit", class: "button button--accent", disabled: () => !model.canAdd() }, "Save word"),
    h("p", { class: "home__added", role: "status" }, () => {
      const word = model.added.subscribe();
      return word ? `Saved ${word}.` : "";
    }),
  );
}

function SentencesEntry({ model }) {
  return h(
    "button",
    { type: "button", class: "home__sentences", onClick: model.practiceSentences },
    h(Icon, { name: "sentences", class: "home__sentences-icon" }),
    h(
      "span",
      { class: "home__sentences-text" },
      h("span", { class: "home__sentences-title" }, "Practice with sentences"),
      h("span", { class: "home__sentences-hint" }, "AI writes new sentences from the words you are learning."),
    ),
    h("span", { class: "home__sentences-start" }, "Start"),
  );
}

/** The start page of logged in users: the word search first, then the levels and adding a word. */
export function Home() {
  const model = HomeContext.use();

  return h(
    "section",
    { class: "home" },
    h(
      "div",
      { class: "home__search" },
      h("p", { class: "home__greeting" }, model.greeting),
      h("h1", { class: "home__title" }, "Look up a word"),
      h(SearchBar, { large: true }),
      h(
        "p",
        { class: "home__hint" },
        "You get the translation and all forms of the word, and can save it to your list in one click.",
      ),
    ),
    h(
      "ul",
      { class: "home__levels", "aria-label": "Your words per level" },
      LEVELS.map(({ level, label }) => h(LevelTile, { model, level, label })),
    ),
    h(
      "div",
      { class: "home__more" },
      h(AddWord, { model }),
      () => model.sentencesAvailable() && h(SentencesEntry, { model }),
    ),
    h(
      "p",
      { class: "home__grammar" },
      "Grammar: ",
      h("a", { href: "#/grammar/verbs" }, "Verb groups"),
    ),
  );
}
