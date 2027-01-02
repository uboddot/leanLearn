import { h } from "../../laf/index.js";
import { AuthContext, FeedbackContext, NavContext } from "../../contexts.js";
import { VERB_GROUP_NUMBERS } from "../../models/NavModel.js";
import { Icon } from "../shared/Icon.js";
import { linkCSS } from "../shared/util.js";

linkCSS("Nav.css", import.meta.url);

const LINKS = [
  { page: "home", label: "Home" },
  { page: "practice", label: "Practice" },
];

const current = (active) => () => (active() ? "page" : false);

/** The pages behind More: the vocabulary, the phrases, the word lists, the grammar pages and the feedback form. */
function Menu({ model, feedback }) {
  return h(
    null,
    {},
    // a click outside the menu closes it; on a phone it also dims the page
    h("div", { class: "nav__backdrop", onClick: model.closeMenu }),
    h(
      "div",
      { id: "nav-menu", class: "nav__menu" },
      h(
        "a",
        {
          href: "#/words",
          class: "nav__menu-link",
          "aria-current": current(() => model.isActive("words")),
          onClick: model.closeMenu,
        },
        "Vocabulary",
      ),
      h(
        "a",
        {
          href: "#/phrases",
          class: "nav__menu-link",
          "aria-current": current(() => model.isActive("phrases")),
          onClick: model.closeMenu,
        },
        "Phrases",
      ),
      h(
        "a",
        {
          href: "#/lists",
          class: "nav__menu-link",
          "aria-current": current(() => model.isActive("lists")),
          onClick: model.closeMenu,
        },
        "Word lists",
      ),
      h("p", { id: "nav-grammar", class: "nav__menu-heading" }, "Grammar"),
      h(
        "div",
        { class: "nav__menu-group", role: "group", "aria-labelledby": "nav-grammar nav-verbs" },
        h("span", { id: "nav-verbs", class: "nav__menu-label" }, "Verbs"),
        h(
          "div",
          { class: "nav__menu-numbers" },
          VERB_GROUP_NUMBERS.map((number) =>
            h(
              "a",
              {
                href: `#/grammar/verbs/${number}`,
                class: "nav__menu-number",
                "aria-label": `Verb group ${number}`,
                "aria-current": current(() => model.isGroupActive(number)),
                onClick: model.closeMenu,
              },
              String(number),
            ),
          ),
        ),
      ),
      h(
        "button",
        {
          type: "button",
          class: "nav__menu-link nav__menu-button",
          onClick: () => {
            model.closeMenu();
            feedback.show();
          },
        },
        "Send feedback",
      ),
    ),
  );
}

/**
 * The page links. In the header on a desktop, a tab bar at the bottom on a phone, with Log out.
 * More opens a dropdown on a desktop and an overlay on a phone.
 */
export function Nav() {
  const model = NavContext.use();
  const auth = AuthContext.use();
  const feedback = FeedbackContext.use();

  return h(
    "nav",
    {
      class: "nav",
      "aria-label": "Main",
      onKeydown: (e) => e.key === "Escape" && model.closeMenu(),
    },
    LINKS.map(({ page, label }) =>
      h(
        "a",
        {
          href: `#/${page}`,
          class: "nav__link",
          "aria-current": current(() => model.isActive(page)),
        },
        h(Icon, { name: page, class: "nav__icon" }),
        label,
      ),
    ),
    h(
      "div",
      { class: "nav__more" },
      h(
        "button",
        {
          type: "button",
          class: () => (model.inMenu() ? "nav__link nav__link--active" : "nav__link"),
          "aria-expanded": () => String(model.menuOpen.subscribe()),
          "aria-controls": "nav-menu",
          onClick: model.toggleMenu,
        },
        h(Icon, { name: "more", class: "nav__icon" }),
        "More",
        h(Icon, { name: "chevron", class: "nav__chevron" }),
      ),
      () => model.menuOpen.subscribe() && h(Menu, { model, feedback }),
    ),
    h(
      "button",
      { type: "button", class: "nav__link nav__logout", onClick: auth.logout },
      h(Icon, { name: "logout", class: "nav__icon" }),
      "Log out",
    ),
  );
}
