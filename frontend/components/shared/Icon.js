import { h } from "../../laf/index.js";

/** stroke paths of the icons, drawn on a 24 × 24 grid */
const PATHS = {
  home: ["M3 11l9-7 9 7", "M5 10v10h14V10"],
  words: ["M8 6h13M8 12h13M8 18h13", "M4 6h.01M4 12h.01M4 18h.01"],
  practice: ["M5 7h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z", "M7 4h12a2 2 0 0 1 2 2v11"],
  logout: ["M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4", "M15 16l4-4-4-4", "M19 12H9"],
  search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "M20 20l-4-4"],
  sentences: ["M4 6h16M4 12h10M4 18h7", "M18 14l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z"],
  chevron: ["M9 6l6 6-6 6"],
  more: ["M4 6h16M4 12h16M4 18h16"],
  thumbUp: ["M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z", "M7 10l4-7a2.5 2.5 0 0 1 2.5 2.5V9h5.3a2 2 0 0 1 2 2.3l-1.3 8A2 2 0 0 1 17.5 21H7"],
  check: ["M5 12l5 5L20 7"],
};

/**
 * A line icon in the current text color, hidden from screen readers: the button or link that holds it
 * names the action.
 * @param {{name: keyof PATHS, class?: string}} props
 */
export function Icon({ name, class: className = "icon" }) {
  return h(
    "svg",
    {
      class: className,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    },
    PATHS[name].map((d) => h("path", { d })),
  );
}
