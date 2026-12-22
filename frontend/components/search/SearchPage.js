import { h } from "../../laf/index.js";
import { SearchContext } from "../../contexts.js";
import { Forms } from "../shared/Forms.js";
import { SearchBar } from "./SearchBar.js";
import { GrammarLine, TranslationText } from "../shared/TranslationText.js";
import { linkCSS } from "../shared/util.js";

linkCSS("SearchPage.css", import.meta.url);

function SearchResult({ entry }) {
  const model = SearchContext.use();
  const forms = model.inflection(entry);

  return h(
    "li",
    { class: "search-result" },
    h(
      "header",
      { class: "search-result__head" },
      h("strong", { class: "search-result__lemma" }, entry.lemma),
      entry.ipa && h("span", { class: "search-result__ipa" }, entry.ipa),
      h("span", { class: "search-result__pos" }, model.posOf(entry)),
      h(
        "a",
        { class: "search-result__source", href: model.sourceUrl(entry), target: "_blank", rel: "noopener" },
        "Wiktionary",
      ),
    ),
    model.grammarOf(entry).length > 0 &&
      h("p", { class: "search-result__grammar" }, h(GrammarLine, { parts: model.grammarOf(entry) })),
    model.formOf(entry) &&
      h("p", { class: "search-result__form" }, h("em", {}, entry.word), " is the ", model.formOf(entry)),
    h(
      "ol",
      { class: "search-result__glosses" },
      model.sensesOf(entry).map((sense) =>
        h("li", { class: "search-result__gloss" }, h(TranslationText, { translation: sense })),
      ),
    ),
    h(
      "div",
      { class: "search-result__actions" },
      h(
        "button",
        {
          type: "button",
          class: "search-result__forms",
          "aria-expanded": () => String(forms.open.subscribe()),
          onClick: forms.toggle,
        },
        () => (forms.open.subscribe() ? "Hide forms" : "Show forms"),
      ),
      h(
        "button",
        {
          type: "button",
          class: "search-result__add",
          "aria-label": `${model.addLabel(entry)}: ${entry.lemma}, with all its meanings`,
          disabled: () => model.adding.subscribe() || model.isAdded(entry),
          onClick: () => model.add(entry),
        },
        () => (model.isAdded(entry) ? "Added" : model.addLabel(entry)),
      ),
    ),
    () => forms.open.subscribe() && h(Forms, { model: forms }),
  );
}

/** one English sense with its Finnish words; picking a word looks it up */
function TranslationGroup({ group }) {
  const model = SearchContext.use();

  return h(
    "li",
    { class: "translation-group" },
    h(
      "p",
      { class: "translation-group__head" },
      h("span", { class: "translation-group__pos" }, model.posOf(group)),
      group.sense && h("span", { class: "translation-group__sense" }, group.sense),
    ),
    h(
      "ul",
      { class: "translation-group__words" },
      group.words.map((word) =>
        h(
          "li",
          {},
          h(
            "button",
            {
              type: "button",
              class: "translation-group__word",
              "aria-label": `Look up ${word}`,
              onClick: () => model.lookUp(word),
            },
            word,
          ),
        ),
      ),
    ),
  );
}

export function SearchPage() {
  const model = SearchContext.use();

  return h(
    "section",
    { class: "search-page" },
    h(SearchBar),
    h("h1", {}, "Results for ", h("em", {}, model.term)),
    () => model.error.subscribe() && h("p", { class: "search-page__error" }, model.error),
    () => model.loading.subscribe() && h("p", { class: "search-page__status" }, "Searching…"),
    () => model.noResults() && h("p", { class: "search-page__status" }, model.emptyMessage),
    h("ul", { class: "search-page__results" }, () =>
      model.results.subscribe().map((entry) => h(SearchResult, { entry })),
    ),
    h("ul", { class: "search-page__translations" }, () =>
      model.translationGroups.subscribe().map((group) => h(TranslationGroup, { group })),
    ),
    h(
      "p",
      { class: "search-page__credit" },
      "Meanings from ",
      h("a", { href: "https://en.wiktionary.org", target: "_blank", rel: "noopener" }, "Wiktionary"),
      " (CC BY-SA) via ",
      h("a", { href: "https://wiktapi.dev", target: "_blank", rel: "noopener" }, "wiktapi.dev"),
    ),
  );
}
