import { h } from "../laf/index.js";
import { SearchContext } from "../contexts.js";
import { linkCSS } from "./util.js";

linkCSS("SearchBar.css");

export function SearchBar() {
  const model = SearchContext.use();

  return h(
    "form",
    {
      class: "search-bar",
      role: "search",
      onSubmit: (e) => {
        e.preventDefault();
        model.search();
      },
    },
    h("input", {
      type: "search",
      placeholder: "Look up a Finnish word, e.g. taloon",
      "aria-label": "Look up a Finnish word",
      value: model.query,
      onInput: (e) => model.query.update(e.target.value),
    }),
    h("button", { type: "submit", disabled: () => !model.canSearch() }, "Search"),
  );
}
