import { h } from "../laf/index.js";
import { CefrListContext } from "../contexts.js";
import { SOURCE } from "../models/CefrListModel.js";
import { GrammarLine } from "./TranslationText.js";
import { linkCSS } from "./util.js";

linkCSS("CefrLists.css");

/** one word: the Finnish word with its pronunciation and grammar, then its translations */
function CefrWordRow({ model, word }) {
  return h(
    "li",
    { class: "cefr-lists__word" },
    h(
      "span",
      { class: "cefr-lists__head" },
      h(
        "span",
        { class: "cefr-lists__original" },
        h("span", { lang: "fi" }, word.original),
        word.ipa && h("span", { class: "cefr-lists__ipa" }, word.ipa),
      ),
      h(GrammarLine, { parts: model.grammarOf(word) }),
    ),
    h("span", { class: "cefr-lists__translations" }, model.translationsText(word)),
  );
}

/** a read-only preview of the shared CEFR word lists, one level at a time */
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
