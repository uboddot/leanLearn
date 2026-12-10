import { h } from "../laf/index.js";
import { SearchContext } from "../contexts.js";
import { Icon } from "./Icon.js";
import { linkCSS } from "./util.js";

linkCSS("SearchBar.css");

/**
 * The word search. `large` is the big one on the home page; the result page shows the normal one to
 * search again.
 * @param {{large?: boolean}} props
 */
export function SearchBar({ large = false } = {}) {
  const model = SearchContext.use();

  return h(
    "form",
    {
      class: large ? "search-bar search-bar--large" : "search-bar",
      role: "search",
      onSubmit: (e) => {
        e.preventDefault();
        model.search();
      },
    },
    h(
      "label",
      { class: "search-bar__field" },
      h(Icon, { name: "search", class: "search-bar__icon" }),
      h("span", { class: "visually-hidden" }, "Look up a Finnish word"),
      h("input", {
        type: "search",
        placeholder: large ? "e.g. kirja, juosta, talo…" : "Look up a Finnish word, e.g. taloon",
        value: model.query,
        onInput: (e) => model.query.update(e.target.value),
      }),
    ),
    h(
      "button",
      { type: "submit", class: "button button--accent search-bar__submit", disabled: () => !model.canSearch() },
      "Search",
    ),
  );
}
