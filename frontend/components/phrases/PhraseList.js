import { h } from "../../laf/index.js";
import { PhraseListContext } from "../../contexts.js";
import { PhraseEditor } from "./PhraseEditor.js";
import { TagChips, TagFilter } from "../shared/TagChips.js";
import { linkCSS, modal } from "../shared/util.js";

linkCSS("PhraseList.css", import.meta.url);

/** a quiet text button of a phrase */
const action = (label, ariaLabel, onClick, modifier = "") =>
  h(
    "button",
    { type: "button", class: `phrase-card__action ${modifier}`.trim(), "aria-label": ariaLabel, onClick },
    label,
  );

/** a scene by its title and line count, a phrase by its text and translation; then level and actions */
function PhraseCard({ model, phrase }) {
  const scene = model.isScene(phrase);
  const name = scene ? `scene ${model.sceneTitle(phrase)}` : model.phraseText(phrase);
  return h(
    "li",
    { class: "phrase-card" },
    h(
      "div",
      { class: "phrase-card__body" },
      scene
        ? [
            h("p", { class: "phrase-card__title" }, model.sceneTitle(phrase)),
            h("p", { class: "phrase-card__meta" }, `Scene · ${model.lineCountLabel(phrase)}`),
          ]
        : [
            h("p", { class: "phrase-card__text", lang: "fi" }, model.phraseText(phrase)),
            h("p", { class: "phrase-card__translation" }, model.phraseTranslation(phrase)),
          ],
      h(TagChips, { tags: phrase.tags ?? [], class: "phrase-card__tags" }),
    ),
    h(
      "div",
      { class: "phrase-card__actions" },
      h(
        "span",
        { class: "level-badge", "data-level": phrase.level, title: `Level ${phrase.level} of 4` },
        phrase.level,
      ),
      action("Edit", `Edit ${name}`, () => model.edit(phrase)),
      action("Delete", `Delete ${name}`, () => model.remove(phrase.id), "phrase-card__action--delete"),
    ),
  );
}

/** the user's phrases and scenes, newest first */
export function PhraseList() {
  const model = PhraseListContext.use();

  return h(
    "section",
    { class: "phrase-list" },
    h(
      "div",
      { class: "phrase-list__header" },
      h("h1", { class: "phrase-list__title" }, "Phrases", h("span", { class: "phrase-list__count" }, model.countLabel)),
      h(
        "div",
        { class: "phrase-list__add" },
        h("button", { type: "button", class: "button button--outline", onClick: model.openScene }, "Add scene"),
        h("button", { type: "button", class: "button button--accent", onClick: model.openPhrase }, "Add phrase"),
      ),
    ),
    () => model.error.subscribe() && h("p", { class: "phrase-list__error" }, model.error),
    h(TagFilter, {
      label: "Filter by tags",
      options: () => model.filterTags().map((tag) => ({ value: tag, label: tag })),
      isSelected: model.isTagSelected,
      onToggle: model.toggleTag,
    }),
    () => model.emptyMessage() && h("p", { class: "phrase-list__empty" }, model.emptyMessage()),
    h("ul", { class: "phrase-list__items" }, () =>
      model.shown().map((phrase) => h(PhraseCard, { model, phrase })),
    ),
    () => model.draft.editing.subscribe() && modal(h(PhraseEditor, { draft: model.draft })),
  );
}
