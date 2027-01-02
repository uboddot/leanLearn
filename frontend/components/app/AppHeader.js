import { h } from "../../laf/index.js";
import { AuthContext, FeedbackContext, NavContext } from "../../contexts.js";
import { Logo } from "../shared/Logo.js";
import { Nav } from "./Nav.js";
import { linkCSS } from "../shared/util.js";

linkCSS("AppHeader.css", import.meta.url);

/**
 * Top bar of the logged in pages: logo, navigation, the username as link to the profile, Send feedback
 * and Log out. On a phone all but the navigation and Log out stay here.
 */
export function AppHeader() {
  const auth = AuthContext.use();
  const nav = NavContext.use();
  const feedback = FeedbackContext.use();
  const username = () => auth.user.subscribe()?.username;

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
        h(
          "a",
          {
            href: "#/profile",
            class: "app-header__profile",
            "aria-label": () => `${username()}, profile`,
            "aria-current": () => (nav.isActive("profile") ? "page" : false),
          },
          username,
        ),
        h("button", { type: "button", class: "button button--outline", onClick: feedback.show }, "Send feedback"),
        h(
          "button",
          { type: "button", class: "button button--outline app-header__logout", onClick: auth.logout },
          "Log out",
        ),
      ),
    ),
  );
}
