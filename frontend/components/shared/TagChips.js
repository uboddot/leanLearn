import { h } from "../../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("TagChips.css", import.meta.url);

/** the tags of a word or phrase as read-only chips, for list rows and cards; nothing without tags */
export function TagChips({ tags = [], class: className = "" }) {
  // a component has to return an element: an empty fragment renders nothing
  if (tags.length === 0) return h(null);
  return h(
    "ul",
    { class: `tag-chips ${className}`.trim(), "aria-label": "Tags" },
    tags.map((tag) => h("li", { class: "tag-chip" }, tag)),
  );
}

/**
 * A row of chips that are toggle buttons, e.g. to filter a list by tags or choose the tag to practise.
 * Nothing while there are no options.
 * @param {{
 *   label: string,
 *   options: () => {value: any, label: string}[],
 *   isSelected: (value: any) => boolean,
 *   onToggle: (value: any) => void,
 * }} props options is read reactively
 */
export function TagFilter({ label, options, isSelected, onToggle }) {
  return h("div", { class: "tag-filter" }, () => {
    const list = options();
    return (
      list.length > 0 &&
      h(
        "div",
        { class: "tag-chips", role: "group", "aria-label": label },
        list.map(({ value, label: text }) =>
          h(
            "button",
            {
              type: "button",
              // null stands for no tag, e.g. "All"
              class: value === null ? "tag-chip tag-chip--toggle tag-chip--all" : "tag-chip tag-chip--toggle",
              "aria-pressed": () => String(isSelected(value)),
              onClick: () => onToggle(value),
            },
            text,
          ),
        ),
      )
    );
  });
}
