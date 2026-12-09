import { h } from "../laf/index.js";
import { AuthContext } from "../contexts.js";
import { linkCSS } from "./util.js";

linkCSS("UserBar.css");

export function UserBar() {
  const model = AuthContext.use();

  return h(
    "header",
    { class: "user-bar" },
    h("span", {}, "Logged in as ", h("strong", {}, () => model.user.subscribe()?.username)),
    h("button", { type: "button", class: "user-bar__logout", onClick: model.logout }, "Log out"),
  );
}
