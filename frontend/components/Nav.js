import { h } from "../laf/index.js";
import { AuthContext, NavContext } from "../contexts.js";
import { Icon } from "./Icon.js";
import { linkCSS } from "./util.js";

linkCSS("Nav.css");

const LINKS = [
  { page: "home", label: "Home" },
  { page: "words", label: "Words" },
  { page: "practice", label: "Practice" },
];

/** The page links. In the header on a desktop, a tab bar at the bottom on a phone, with Log out. */
export function Nav() {
  const model = NavContext.use();
  const auth = AuthContext.use();

  return h(
    "nav",
    { class: "nav", "aria-label": "Main" },
    LINKS.map(({ page, label }) =>
      h(
        "a",
        {
          href: `#/${page}`,
          class: "nav__link",
          "aria-current": () => (model.isActive(page) ? "page" : false),
        },
        h(Icon, { name: page, class: "nav__icon" }),
        label,
      ),
    ),
    h(
      "button",
      { type: "button", class: "nav__link nav__logout", onClick: auth.logout },
      h(Icon, { name: "logout", class: "nav__icon" }),
      "Log out",
    ),
  );
}
