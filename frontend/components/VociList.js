import { h } from "../laf/index.js";
import { VociListContext } from "../contexts.js";
import { EditDialog } from "./EditDialog.js";
import { FormsDialog } from "./FormsDialog.js";
import { LevelTimeline } from "./LevelTimeline.js";
import { GrammarLine, TranslationText } from "./TranslationText.js";
import { linkCSS, modal } from "./util.js";

linkCSS("VociList.css");

/** the main translation, and the other ones behind a toggle */
function Translations({ model, voci }) {
  const others = model.otherTranslations(voci);
  const id = `word-card-more-${voci.id}`;
  return h(
    "div",
    { class: "word-card__translations" },
    h(
      "p",
      { class: "word-card__translation" },
      model.firstTranslation(voci) && h(TranslationText, { translation: model.firstTranslation(voci) }),
      model.hasMoreTranslations(voci) &&
        h(
          "button",
          {
            type: "button",
            class: "word-card__more",
            "aria-expanded": () => String(model.isExpanded(voci.id)),
            "aria-controls": id,
            onClick: () => model.toggleTranslations(voci.id),
          },
          () => model.moreLabel(voci),
        ),
    ),
    () =>
      model.isExpanded(voci.id) &&
      h(
        "ol",
        { id, class: "word-card__others", start: 2 },
        others.map((translation) => h("li", {}, h(TranslationText, { translation }))),
      ),
  );
}

/**
 * one word like a dictionary entry: the headword with its pronunciation, level and grammar line, then
 * the translations, the first example and quiet actions
 */
function WordCard({ model, voci }) {
  const example = voci.examples?.[0];
  return h(
    "li",
    { class: "word-card" },
    h(
      "div",
      { class: "word-card__head" },
      h("span", { class: "word-card__word", lang: "fi" }, voci.original),
      voci.ipa && h("span", { class: "word-card__ipa" }, voci.ipa),
      h(
        "span",
        { class: "level-badge", "data-level": voci.level, title: `Level ${voci.level} of 4` },
        voci.level,
      ),
    ),
    model.grammarLine(voci).length > 0 &&
      h(GrammarLine, { class: "word-card__grammar", parts: model.grammarLine(voci) }),
    h(Translations, { model, voci }),
    example && h("p", { class: "word-card__example", lang: "fi" }, example),
    h(
      "div",
      { class: "word-card__actions" },
      h(
        "button",
        {
          type: "button",
          class: "word-card__action",
          "aria-label": `Forms of ${voci.original}`,
          onClick: () => model.showForms(voci),
        },
        "Forms",
      ),
      h(
        "button",
        {
          type: "button",
          class: "word-card__action",
          "aria-label": `Edit ${voci.original}`,
          onClick: () => model.edit.open(voci),
        },
        "Edit",
      ),
      h(
        "button",
        {
          type: "button",
          class: "word-card__action word-card__action--delete",
          "aria-label": `Delete ${voci.original}`,
          onClick: () => model.remove(voci.id),
        },
        "Delete",
      ),
    ),
  );
}

/** a heading and its words, in a box that scrolls once it holds more than about ten */
function Group({ model, group }) {
  const id = `voci-group-${group.key}`;
  return h(
    "section",
    { class: "voci-list__group", "aria-labelledby": id },
    h(
      "h2",
      { id, class: "voci-list__group-title" },
      group.label,
      h("span", { class: "voci-list__group-count" }, group.vocis.length),
    ),
    h(
      "ul",
      { class: "voci-list__words" },
      group.vocis.map((voci) => h(WordCard, { model, voci })),
    ),
  );
}

/** search and the choice of grouping */
function Toolbar({ model }) {
  return h(
    "div",
    { class: "voci-list__toolbar" },
    h("input", {
      type: "search",
      class: "voci-list__search",
      placeholder: "Search your words",
      "aria-label": "Search your words",
      value: model.query,
      onInput: (e) => model.query.update(e.target.value),
    }),
    h(
      "div",
      { class: "voci-list__sorts", role: "group", "aria-label": "Group by" },
      model.sorts.map(({ sort, label }) =>
        h(
          "button",
          {
            type: "button",
            class: "voci-list__sort",
            "aria-pressed": () => String(model.isSort(sort)),
            onClick: () => model.selectSort(sort),
          },
          label,
        ),
      ),
    ),
  );
}

/** the user's words, like a small dictionary */
export function VociList() {
  const model = VociListContext.use();

  return h(
    "section",
    { class: "voci-list" },
    h(
      "div",
      { class: "voci-list__header" },
      h(
        "h1",
        { class: "voci-list__title" },
        "Vocabulary",
        h("span", { class: "voci-list__count" }, () =>
          model.count() === 1 ? "1 word" : `${model.count()} words`,
        ),
      ),
      h("button", { type: "button", class: "button button--accent", onClick: model.openAdd }, "Add word"),
    ),
    () => model.error.subscribe() && h("p", { class: "voci-list__error" }, model.error),
    h(LevelTimeline, { model: model.timeline }),
    h(Toolbar, { model }),
    () => model.emptyMessage() && h("p", { class: "voci-list__empty" }, model.emptyMessage()),
    h("div", { class: "voci-list__groups" }, () =>
      model.groups().map((group) => h(Group, { model, group })),
    ),
    () => {
      const shown = model.shownForms();
      return shown && modal(h(FormsDialog, { ...shown, onClose: model.closeForms }));
    },
    () => model.edit.editing.subscribe() && modal(h(EditDialog, { editor: model.edit })),
  );
}
