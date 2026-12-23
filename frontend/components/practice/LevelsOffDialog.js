import { h } from "../../laf/index.js";
import { linkCSS } from "../shared/util.js";

linkCSS("LevelsOffDialog.css", import.meta.url);

/**
 * modal at the start of a session without level progression, which the user acknowledges with the button or
 * Escape; a click on the backdrop does not close it
 */
export function LevelsOffDialog({ onAcknowledge }) {
  return h(
    "dialog",
    {
      class: "levels-off-dialog",
      "aria-labelledby": "levels-off-dialog-title",
      "aria-describedby": "levels-off-dialog-text",
      onClose: onAcknowledge,
    },
    h("h2", { id: "levels-off-dialog-title", class: "levels-off-dialog__title" }, "Level progression turned off"),
    h(
      "p",
      { id: "levels-off-dialog-text", class: "levels-off-dialog__text" },
      "Your answers in this session don't change any levels.",
    ),
    h("button", { type: "button", class: "button button--accent", onClick: onAcknowledge }, "Got it"),
  );
}
