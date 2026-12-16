import { h } from "../laf/index.js";
import { CefrListContext } from "../contexts.js";
import { SOURCE } from "../models/CefrListModel.js";
import { Icon } from "./Icon.js";
import { GrammarLine } from "./TranslationText.js";
import { linkCSS } from "./util.js";

linkCSS("CefrLists.css");

/** one word: the Finnish word with its pronunciation and grammar, then its translations; marked if the user has it */
function CefrWordRow({ model, word }) {
  return h(
    "li",
    { class: () => (model.isOwned(word) ? "cefr-lists__word cefr-lists__word--owned" : "cefr-lists__word") },
    h(
      "span",
      { class: "cefr-lists__head" },
      h(
        "span",
        { class: "cefr-lists__original" },
        h("span", { lang: "fi" }, word.original),
        word.ipa && h("span", { class: "cefr-lists__ipa" }, word.ipa),
        () =>
          model.isOwned(word) &&
          h(
            "span",
            { class: "cefr-lists__owned" },
            h(Icon, { name: "check", class: "cefr-lists__owned-icon" }),
            h("span", { class: "visually-hidden" }, "in your words"),
          ),
      ),
      h(GrammarLine, { parts: model.grammarOf(word) }),
    ),
    h("span", { class: "cefr-lists__translations" }, model.translationsText(word)),
  );
}

/** how many words of the level are new to the user, and a button to add the next batch of them */
function ImportBar({ model }) {
  return h(
    "div",
    { class: "cefr-lists__import" },
    h("p", { class: "cefr-lists__import-count" }, model.newLabel),
    h(
      "div",
      { class: "cefr-lists__import-controls" },
      h(
        "label",
        { class: "cefr-lists__batch" },
        h("span", {}, "Words"),
        h("input", {
          type: "number",
          min: 1,
          max: model.maxBatch,
          step: 1,
          inputmode: "numeric",
          value: model.batchSize,
          disabled: () => !model.canImport(),
          onChange: (e) => model.setBatchSize(e.target.value),
        }),
      ),
      h(
        "button",
        {
          type: "button",
          class: "button button--accent",
          disabled: () => !model.canImport(),
          onClick: () => model.importBatch(),
        },
        () => (model.importing.subscribe() ? "Adding…" : "Add to my words"),
      ),
    ),
    h("p", { class: "cefr-lists__import-result", role: "status" }, () => model.importResult.subscribe() ?? ""),
  );
}

/** the shared CEFR word lists, one level at a time; the next words of a list can be added to the user's words */
export function CefrLists() {
  const model = CefrListContext.use();

  return h(
    "section",
    { class: "cefr-lists" },
    h(
      "div",
      { class: "cefr-lists__header" },
      h("h1", { class: "cefr-lists__title" }, "Word lists", h("span", { class: "cefr-lists__count" }, model.countLabel)),
      h("p", { class: "cefr-lists__hint" }, "The Finnish words a learner meets first, by CEFR level."),
    ),
    h("div", { class: "cefr-lists__levels", role: "group", "aria-label": "Level" }, () =>
      model.levels.subscribe().map(({ level, count }) =>
        h(
          "button",
          {
            type: "button",
            class: "cefr-lists__level",
            "aria-pressed": () => String(model.isSelected(level)),
            onClick: () => model.select(level),
          },
          level,
          h("span", { class: "cefr-lists__level-count" }, count),
        ),
      ),
    ),
    () => model.showImport() && h(ImportBar, { model }),
    h(
      "label",
      { class: "cefr-lists__filter" },
      h("span", { class: "visually-hidden" }, "Filter the list"),
      h("input", {
        type: "search",
        placeholder: "Filter by Finnish or English",
        value: model.query,
        onInput: (e) => model.query.update(e.target.value),
      }),
    ),
    () => model.error.subscribe() && h("p", { class: "cefr-lists__error" }, model.error),
    () => model.loading.subscribe() && h("p", { class: "cefr-lists__empty", role: "status" }, "Loading…"),
    () => model.emptyMessage() && h("p", { class: "cefr-lists__empty" }, model.emptyMessage()),
    h("ul", { class: "cefr-lists__words" }, () => model.visible().map((word) => h(CefrWordRow, { model, word }))),
    h("p", { class: "cefr-lists__source" }, "Source: ", SOURCE),
  );
}
