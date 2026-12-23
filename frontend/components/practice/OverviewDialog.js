import { h } from "../../laf/index.js";
import { TranslationText } from "../shared/TranslationText.js";
import { linkCSS } from "../shared/util.js";

linkCSS("OverviewDialog.css", import.meta.url);

/** the translation of an entry: the translations of a word or phrase, or the lines of a scene with theirs */
const EntryTranslation = ({ entry }) =>
  entry.lines.length > 0
    ? h(
        "ol",
        { class: "overview-dialog__lines" },
        entry.lines.map(({ speaker, text, translation }) =>
          h(
            "li",
            {},
            speaker && h("span", { class: "overview-dialog__speaker" }, speaker),
            h("span", { lang: "fi" }, text),
            h("span", { class: "overview-dialog__translation" }, translation),
          ),
        ),
      )
    : h(
        "ul",
        { class: "overview-dialog__translations" },
        entry.translations.length > 0
          ? entry.translations.map((translation) =>
              h("li", { class: "overview-dialog__translation" }, h(TranslationText, { translation })),
            )
          : h("li", { class: "overview-dialog__none" }, "No translation"),
      );

/**
 * modal that lists the cards behind one count of the session's progress; a click on an entry shows or hides its
 * translation. Escape, the close button or the backdrop close it
 */
export function OverviewDialog({ model, title }) {
  return h(
    "dialog",
    {
      class: "overview-dialog",
      "aria-labelledby": "overview-dialog-title",
      onClose: model.closeOverview,
      // a click on the dialog itself, not its content, is a click on the backdrop
      onClick: (e) => e.target === e.currentTarget && model.closeOverview(),
    },
    h(
      "div",
      { class: "overview-dialog__content" },
      h(
        "header",
        { class: "overview-dialog__head" },
        h("h2", { id: "overview-dialog-title", class: "overview-dialog__title" }, () =>
          `${title} · ${model.overviewEntries().length}`,
        ),
        h(
          "button",
          { type: "button", class: "overview-dialog__close", "aria-label": "Close", onClick: model.closeOverview },
          "×",
        ),
      ),
      h("ol", { class: "overview-dialog__list" }, () =>
        model.overviewEntries().map((entry) =>
          h(
            "li",
            { class: "overview-dialog__item" },
            h(
              "button",
              {
                type: "button",
                class: "overview-dialog__entry",
                "aria-expanded": () => String(model.isOverviewOpened(entry.key)),
                onClick: () => model.toggleOverviewEntry(entry.key),
              },
              h("span", { lang: "fi" }, entry.text),
              entry.senseLabel && h("span", { class: "overview-dialog__sense" }, entry.senseLabel),
            ),
            // only this part renders again when the entry is opened, so the focus and the scroll position stay
            h("div", {}, () => model.isOverviewOpened(entry.key) && h(EntryTranslation, { entry })),
          ),
        ),
      ),
    ),
  );
}
