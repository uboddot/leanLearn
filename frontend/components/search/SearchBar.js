import { h } from "../../laf/index.js";
import { SearchContext } from "../../contexts.js";
import { Icon } from "../shared/Icon.js";
import { linkCSS } from "../shared/util.js";

linkCSS("SearchBar.css", import.meta.url);

const DIRECTIONS = [
  { value: "fi", label: "FI → EN", title: "Finnish to English" },
  { value: "en", label: "EN → FI", title: "English to Finnish" },
];

/** picks whether the search looks up a Finnish word or translates an English one */
function DirectionToggle() {
  const model = SearchContext.use();

  return h(
    "div",
    { class: "search-bar__direction", role: "group", "aria-label": "Search direction" },
    DIRECTIONS.map(({ value, label, title }) =>
      h(
        "button",
        {
          type: "button",
          class: "search-bar__direction-option",
          title,
          "aria-pressed": () => String(model.direction.subscribe() === value),
          onClick: () => model.setDirection(value),
        },
        label,
      ),
    ),
  );
}

/**
 * The word search, Finnish → English or English → Finnish. `large` is the big one on the home page;
 * the result page shows the normal one to search again.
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
    h(DirectionToggle),
    h(
      "label",
      { class: "search-bar__field" },
      h(Icon, { name: "search", class: "search-bar__icon" }),
      h("span", { class: "visually-hidden" }, model.label),
      h("input", {
        type: "search",
        placeholder: () => model.placeholder(large),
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
