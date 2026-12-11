import { h } from "../laf/index.js";
import { SearchContext } from "../contexts.js";
import { Forms } from "./Forms.js";
import { SearchBar } from "./SearchBar.js";
import { linkCSS } from "./util.js";

linkCSS("SearchPage.css");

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
      h("span", { class: "search-result__pos" }, entry.pos),
      h(
        "a",
        { class: "search-result__source", href: model.sourceUrl(entry), target: "_blank", rel: "noopener" },
        "Wiktionary",
      ),
    ),
    model.formOf(entry) &&
      h("p", { class: "search-result__form" }, h("em", {}, entry.word), " is the ", model.formOf(entry)),
    h(
      "ol",
      { class: "search-result__glosses" },
      entry.glosses.map((gloss) => h("li", { class: "search-result__gloss" }, gloss)),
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

export function SearchPage() {
  const model = SearchContext.use();

  return h(
    "section",
    { class: "search-page" },
    h(SearchBar),
    h("h1", {}, "Results for ", h("em", {}, model.term)),
    () => model.error.subscribe() && h("p", { class: "search-page__error" }, model.error),
    () => model.loading.subscribe() && h("p", { class: "search-page__status" }, "Searching…"),
    () => model.noResults() && h("p", { class: "search-page__status" }, "No results."),
    h("ul", { class: "search-page__results" }, () =>
      model.results.subscribe().map((entry) => h(SearchResult, { entry })),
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
