import { h } from "../../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("Forms.css", import.meta.url);

/** the forms of one table cell; the looked up word is highlighted */
function Cell({ model, cell }) {
  return h(
    "td",
    {},
    cell.length === 0
      ? "—"
      : cell.map(({ form, rare }, i) => [
          i > 0 && ", ",
          h(
            "span",
            { class: model.isLookedUp(form) ? "forms__form forms__form--looked-up" : "forms__form" },
            form,
          ),
          rare && h("small", { class: "forms__rare" }, " (rare)"),
        ]),
  );
}

function Table({ model, columns, rows }) {
  return h(
    "div",
    { class: "forms__scroll" },
    h(
      "table",
      { class: "forms__table" },
      h("thead", {}, h("tr", {}, h("td", {}), columns.map((c) => h("th", { scope: "col" }, c)))),
      h("tbody", {}, () =>
        rows().map(([head, ...cells]) =>
          h(
            "tr",
            {},
            h("th", { scope: "row" }, head),
            cells.map((cell) => h(Cell, { model, cell })),
          ),
        ),
      ),
    ),
  );
}

/** a row of toggle buttons, one per option */
function Options({ label, options, selected, onSelect }) {
  return h("div", { class: "forms__options", role: "group", "aria-label": label }, () =>
    options().map((option) =>
      h(
        "button",
        {
          type: "button",
          class: "forms__option",
          "aria-pressed": () => String(selected() === option),
          onClick: () => onSelect(option),
        },
        option,
      ),
    ),
  );
}

function Declension({ model }) {
  return h(Table, {
    model,
    columns: ["singular", "plural"],
    rows: () => model.declensionRows().map((r) => [r.case, r.singular, r.plural]),
  });
}

/** e.g. "Group 2 · stem syö- · past participle syönyt", without the unknown parts */
function verbInfoText({ group, stem, pastParticiple }) {
  const text = [
    group !== null && `group ${group}`,
    stem !== null && `stem ${stem}-`,
    pastParticiple !== null && `past participle ${pastParticiple}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Conjugation({ model }) {
  return h(
    "div",
    { class: "forms__conjugation" },
    () => model.verbInfo() && h("p", { class: "forms__verb-info" }, verbInfoText(model.verbInfo())),
    h(Options, {
      label: "Mood",
      options: model.moods,
      selected: model.selectedMood,
      onSelect: model.selectMood,
    }),
    h(Options, {
      label: "Tense",
      options: model.tenses,
      selected: model.selectedTense,
      onSelect: model.selectTense,
    }),
    h(Options, {
      label: "Voice",
      options: model.voices,
      selected: model.selectedVoice,
      onSelect: model.selectVoice,
    }),
    h(Table, {
      model,
      columns: ["affirmative", "negative"],
      rows: () => model.conjugationRows().map((r) => [r.person, r.affirmative, r.negative]),
    }),
  );
}

/** the declension table or conjugation grid of a word */
export function Forms({ model }) {
  return h(
    "div",
    { class: "forms" },
    () => model.loading.subscribe() && h("p", { class: "forms__status" }, "Loading forms…"),
    () => model.error.subscribe() && h("p", { class: "forms__error" }, model.error),
    () => model.empty() && h("p", { class: "forms__status" }, "No forms found."),
    () =>
      model.posOptions().length > 1 &&
      h(Options, {
        label: "Part of speech",
        options: model.posOptions,
        selected: model.selectedPos,
        onSelect: model.selectPos,
      }),
    () => model.hasTable() && h(model.isVerb() ? Conjugation : Declension, { model }),
  );
}
