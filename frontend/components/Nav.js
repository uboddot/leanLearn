import { h } from "../laf/index.js";
import { NavContext } from "../contexts.js";
import { linkCSS } from "./util.js";

linkCSS("Nav.css");

const LINKS = [
  { page: "words", label: "Words" },
  { page: "practice", label: "Practice" },
];

export function Nav() {
  const model = NavContext.use();

  return h(
    "nav",
    { class: "nav" },
    LINKS.map(({ page, label }) =>
      h(
        "a",
        {
          href: `#/${page}`,
          class: "nav__link",
          "aria-current": () => (model.isActive(page) ? "page" : false),
        },
        label,
      ),
    ),
  );
}
