import { h } from "../../laf/index.js";
import { VociListContext } from "../../contexts.js";
import { EditDialog } from "../shared/EditDialog.js";
import { ExampleDraftField } from "./ExampleDraftField.js";
import { FormsDialog } from "../shared/FormsDialog.js";
import { LetterIndex } from "../shared/LetterIndex.js";
import { LevelTimeline } from "./LevelTimeline.js";
import { SplitDialog } from "./SplitDialog.js";
import { TagChips, TagFilter } from "../shared/TagChips.js";
import { GrammarLine, TranslationText } from "../shared/TranslationText.js";
import { linkCSS, modal } from "../shared/util.js";

linkCSS("VociList.css", import.meta.url);

/**
 * the main translation, and the other ones behind a toggle; the model knows which are shown, see
 * VociListModel.js or CefrListModel.js
 */
export function Translations({ model, voci }) {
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

/** a quiet text button of a sense */
const action = (label, ariaLabel, onClick, modifier = "") =>
  h(
    "button",
    { type: "button", class: `word-card__action ${modifier}`.trim(), "aria-label": ariaLabel, onClick },
    label,
  );

/** the sentence input right in the card, with Save and Cancel */
function ExampleForm({ model, draft, name }) {
  return h(
    "form",
    {
      class: "word-card__example-form",
      onSubmit: (e) => {
        e.preventDefault();
        model.saveDraft();
      },
    },
    h(ExampleDraftField, { draft, label: `Example sentence for ${name}`, focus: true }),
    h(
      "div",
      { class: "word-card__example-actions" },
      h(
        "button",
        { type: "submit", class: "word-card__action", disabled: () => !draft.canSave() },
        () => (draft.busy.subscribe() ? "Saving…" : "Save"),
      ),
      action("Cancel", "Cancel the example sentence", model.closeDraft),
    ),
  );
}

/**
 * asks for an example sentence, which practice shows to tell the senses of a word apart; "Add example"
 * opens an input right here
 */
function ExampleHint({ model, voci, name }) {
  return h("div", { class: "word-card__example-hint" }, () => {
    const draft = model.draftFor(voci);
    if (draft) return h(ExampleForm, { model, draft, name });
    return [
      h("span", {}, "Add an example sentence, so practice can tell the senses apart."),
      h(
        "span",
        { class: "word-card__example-actions" },
        action("Add example", `Add an example sentence to ${name}`, () => model.addExampleTo(voci)),
        model.canSuggestExamples() &&
          action("✨ Suggest", `Let the AI suggest an example sentence for ${name}`, () =>
            model.suggestExampleFor(voci),
          ),
      ),
    ];
  });
}

/**
/**
 * one sense of a word: its number if the word has more, its own grammar if the senses differ in it, its
 * translations, level, first example and quiet actions
 */
function Sense({ model, voci }) {
  const example = voci.examples?.[0];
  const number = model.isNumbered(voci) ? model.senseNumber(voci) : 0;
  const name = number ? `sense ${number} of ${voci.original}` : voci.original;
  const target = model.mergeTarget(voci);
  return h(
    "li",
    { class: "word-card__sense" },
    number > 0 && h("span", { class: "word-card__number" }, `${number}.`),
    h(
      "div",
      { class: "word-card__body" },
      model.senseGrammar(voci).length > 0 &&
        h(GrammarLine, { class: "word-card__grammar", parts: model.senseGrammar(voci) }),
      h(Translations, { model, voci }),
      example && h("p", { class: "word-card__example", lang: "fi" }, example),
      model.needsExample(voci) && h(ExampleHint, { model, voci, name }),
      h(TagChips, { tags: voci.tags ?? [], class: "word-card__tags" }),
    ),
    h(
      "div",
      { class: "word-card__actions" },
      h(
        "span",
        { class: "level-badge", "data-level": voci.level, title: `Level ${voci.level} of 4` },
        voci.level,
      ),
      action("Forms", `Forms of ${voci.original}`, () => model.showForms(voci)),
      action("Edit", `Edit ${name}`, () => model.edit.open(voci)),
      model.canSplit(voci) && action("Split", `Split ${name}`, () => model.openSplit(voci)),
      target &&
        action(
          `Merge with ${model.senseNumber(target)}.`,
          `Merge ${name} into sense ${model.senseNumber(target)}`,
          () => model.merge(target.id, voci.id),
        ),
      action("Delete", `Delete ${name}`, () => model.remove(voci.id), "word-card__action--delete"),
    ),
  );
}

/**
 * one word like a dictionary entry: the headword with its pronunciation and the grammar its senses
 * share, then its senses, numbered if there are more
 */
function WordCard({ model, headword }) {
  const ipa = model.headwordIpa(headword);
  const grammar = model.headwordGrammar(headword);
  return h(
    "li",
    { class: "word-card" },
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
      headword.senses.map((voci) => h(Sense, { model, voci })),
    ),
  );
}

/**
 * a heading and its words, in a box that scrolls once it holds more than about ten; of a long group only the first
 * words are rendered until it is opened, see GroupLimitModel.js. Card shows one headword, a word card of the user's
 * words by default
 */
export function Group({ model, group, Card = WordCard }) {
  const id = `voci-group-${group.key}`;
  const wordsId = `voci-words-${group.key}`;
  const limit = model.groupLimit;
  const rest = limit.rest(group);
  const card = (headword) => h(Card, { model, headword });
  return h(
    "section",
    { class: "voci-list__group", "aria-labelledby": id, "data-key": group.key },
    h(
      "h2",
      { id, class: "voci-list__group-title" },
      group.label,
      h("span", { class: "voci-list__group-count" }, group.headwords.length),
    ),
    h(
      "ul",
      { id: wordsId, class: "voci-list__words" },
      limit.first(group).map(card),
      // on its own, so the first cards and the scroll position stay when the group is opened
      () => limit.isOpen(group.key) && rest.map(card),
    ),
    rest.length > 0 &&
      h(
        "button",
        {
          type: "button",
          class: "voci-list__show-all",
          "aria-expanded": () => String(limit.isOpen(group.key)),
          "aria-controls": wordsId,
          onClick: () => limit.toggle(group.key),
        },
        () => limit.label(group),
      ),
  );
}

/** search, and the choice of grouping if the model has sorts (see SORTS in VociListModel.js) */
export function Toolbar({ model, placeholder = "Search your words" }) {
  return h(
    "div",
    { class: "voci-list__toolbar" },
    h("input", {
      type: "search",
      class: "voci-list__search",
      placeholder,
      "aria-label": placeholder,
      value: model.query,
      onInput: (e) => model.query.update(e.target.value),
    }),
    model.sorts &&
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
    h(TagFilter, {
      label: "Filter by tags",
      options: () => model.filterTags().map((tag) => ({ value: tag, label: tag })),
      isSelected: model.isTagSelected,
      onToggle: model.toggleTag,
    }),
    () => model.emptyMessage() && h("p", { class: "voci-list__empty" }, model.emptyMessage()),
    h(
      "div",
      { class: "voci-list__body" },
      h(LetterIndex, { index: model.letterIndex }),
      h("div", { class: "voci-list__groups" }, () =>
        model.groups().map((group) => h(Group, { model, group })),
      ),
    ),
    () => {
      const shown = model.shownForms();
      return shown && modal(h(FormsDialog, { ...shown, onClose: model.closeForms }));
    },
    () => model.edit.editing.subscribe() && modal(h(EditDialog, { editor: model.edit })),
    () => model.splitter.editing.subscribe() && modal(h(SplitDialog, { splitter: model.splitter })),
  );
}
