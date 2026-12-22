import { h } from "../../laf/index.js";
import { Forms } from "./Forms.js";
import { linkCSS } from "./util.js";

linkCSS("FormsDialog.css", import.meta.url);

/**
 * modal with the forms of a saved word, with its main translation unless that is null;
 * Escape, the close button or the backdrop close it
 */
export function FormsDialog({ voci, translation, forms, onClose }) {
  return h(
    "dialog",
    {
      class: "forms-dialog",
      "aria-labelledby": "forms-dialog-title",
      onClose,
      // a click on the dialog itself, not its content, is a click on the backdrop
      onClick: (e) => e.target === e.currentTarget && onClose(),
    },
    h(
      "div",
      { class: "forms-dialog__content" },
      h(
        "header",
        { class: "forms-dialog__head" },
        h(
          "h2",
          { id: "forms-dialog-title", class: "forms-dialog__title" },
          voci.original,
          translation != null &&
            h("span", { class: "forms-dialog__translation" }, translation),
        ),
        h(
          "button",
          { type: "button", class: "forms-dialog__close", "aria-label": "Close", onClick: onClose },
          "×",
        ),
      ),
      h(Forms, { model: forms }),
    ),
  );
}
