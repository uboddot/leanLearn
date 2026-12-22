import { h } from "../../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("Logo.css", import.meta.url);

/** The "lL" mark with the app name, in the page headers. */
export function Logo() {
  return h(
    "span",
    { class: "logo" },
    h("span", { class: "logo__mark", "aria-hidden": "true" }, "lL"),
    "leanLearn",
  );
}
