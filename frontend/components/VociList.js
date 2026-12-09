import { h } from "../laf/index.js";
import { VociListContext } from "../contexts.js";
import { linkCSS } from "./util.js";

linkCSS("VociList.css");

export function VociList() {
  const model = VociListContext.use();

  return h(
    "section",
    { class: "voci-list" },
    h("h1", {}, "Vocabulary"),
    () => model.error.subscribe() && h("p", { class: "voci-list__error" }, model.error),
    h("ul", {}, () =>
      model.vocis.subscribe().map((voci) =>
        h(
          "li",
          { class: "voci-list__item" },
          h("span", {}, voci.original),
          h("span", { class: "voci-list__translation" }, voci.translation),
        ),
      ),
    ),
  );
}
