import { h } from "../../laf/index.js";
import { CefrListContext } from "../../contexts.js";
import { SOURCE } from "../../models/CefrListModel.js";
import { Icon } from "../shared/Icon.js";
import { LetterIndex } from "../shared/LetterIndex.js";
import { GrammarLine } from "../shared/TranslationText.js";
import { linkCSS } from "../shared/util.js";
import { Group, Toolbar, Translations } from "../vocabulary/VociList.js";

linkCSS("CefrLists.css", import.meta.url);

/** the check of a word the user already has, where a saved word shows its level */
const OwnedMark = () =>
  h(
    "span",
    { class: "cefr-lists__owned" },
    h(Icon, { name: "check", class: "cefr-lists__owned-icon" }),
    h("span", { class: "visually-hidden" }, "in your words"),
  );

/** one sense of a list word: its number if the word has more, its own grammar if the senses differ, translations */
function CefrSense({ model, word }) {
  const number = model.isNumbered(word) ? model.senseNumber(word) : 0;
  return h(
    "li",
    { class: () => (model.isOwned(word) ? "word-card__sense word-card__sense--owned" : "word-card__sense") },
    number > 0 && h("span", { class: "word-card__number" }, `${number}.`),
    h(
      "div",
      { class: "word-card__body" },
      model.senseGrammar(word).length > 0 &&
        h(GrammarLine, { class: "word-card__grammar", parts: model.senseGrammar(word) }),
      h(Translations, { model, voci: word }),
    ),
    h("div", { class: "word-card__actions" }, () => model.isOwned(word) && h(OwnedMark, {})),
  );
}

/** one list word like a word of the user: the headword with its pronunciation and shared grammar, its senses */
function CefrCard({ model, headword }) {
  const ipa = model.headwordIpa(headword);
  const grammar = model.headwordGrammar(headword);
  return h(
    "li",
    { class: () => (model.isHeadwordOwned(headword) ? "word-card word-card--owned" : "word-card") },
    h(
      "div",
      { class: "word-card__head" },
      h("span", { class: "word-card__word", lang: "fi" }, headword.original),
      ipa && h("span", { class: "word-card__ipa" }, ipa),
    ),
    grammar.length > 0 && h(GrammarLine, { class: "word-card__grammar", parts: grammar }),
    h(
      "ol",
      { class: "word-card__senses" },
      headword.senses.map((word) => h(CefrSense, { model, word })),
    ),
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

/** the CEFR level picker: one toggle button per level, with its word count */
function Levels({ model }) {
  return h("div", { class: "cefr-lists__levels", role: "group", "aria-label": "Level" }, () =>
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
  );
}

/**
 * the shared CEFR word lists, one level at a time, laid out like the user's words; the next words of a list can
 * be added to the user's words
 */
export function CefrLists() {
  const model = CefrListContext.use();

  return h(
    "section",
    { class: "voci-list cefr-lists" },
    h(
      "div",
      { class: "voci-list__header" },
      h(
        "h1",
        { class: "voci-list__title" },
        "Word lists",
        h("span", { class: "voci-list__count" }, model.countLabel),
      ),
    ),
    h("p", { class: "cefr-lists__hint" }, "The Finnish words a learner meets first, by CEFR level."),
    h(Levels, { model }),
    () => model.showImport() && h(ImportBar, { model }),
    h(Toolbar, { model, placeholder: "Filter by Finnish or English" }),
    () => model.error.subscribe() && h("p", { class: "voci-list__error" }, model.error),
    () => model.loading.subscribe() && h("p", { class: "voci-list__empty", role: "status" }, "Loading…"),
    () => model.emptyMessage() && h("p", { class: "voci-list__empty" }, model.emptyMessage()),
    h(
      "div",
      { class: "voci-list__body" },
      h(LetterIndex, { index: model.letterIndex }),
      h("div", { class: "voci-list__groups" }, () =>
        model.groups().map((group) => h(Group, { model, group, Card: CefrCard })),
      ),
    ),
    h("p", { class: "cefr-lists__source" }, "Source: ", SOURCE),
  );
}
