import { h } from "../../laf/index.js";
import { AuthContext } from "../../contexts.js";
import { Logo } from "../shared/Logo.js";
import { Nav } from "./Nav.js";
import { linkCSS } from "../shared/util.js";

linkCSS("AppHeader.css", import.meta.url);

/** Top bar of the logged in pages: logo, navigation and the user. On a phone only the logo stays here. */
export function AppHeader() {
  const auth = AuthContext.use();

  return h(
    "header",
    { class: "app-header" },
    h(
      "div",
      { class: "app-header__inner" },
      h("a", { href: "#/home", class: "app-header__home", "aria-label": "leanLearn, home" }, h(Logo)),
      h(Nav),
      h(
        "div",
        { class: "app-header__user" },
        h("span", { class: "app-header__name" }, () => auth.user.subscribe()?.username),
        h("button", { type: "button", class: "button button--outline", onClick: auth.logout }, "Log out"),
      ),
    ),
  );
}
