import { h } from "../../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("TranslationText.css", import.meta.url);

/**
 * a translation like a dictionary prints it: its usage labels in italics before it, its note in
 * italics after it; takes a translation shown by models/dictionary.js
 * @param {{translation: {text: string, note: string | null, labels: string}}} props
 */
export function TranslationText({ translation }) {
  return h(
    "span",
    { class: "translation" },
    translation.labels && h("em", { class: "translation__labels" }, translation.labels),
    h("span", { class: "translation__text" }, translation.text),
    translation.note && h("em", { class: "translation__note" }, translation.note),
  );
}

/** the parts of a grammar line, e.g. "noun · talon, taloa, taloja · Kotus 1" */
export function GrammarLine({ parts, class: className = "" }) {
  return h(
    "span",
    { class: `grammar-line ${className}`.trim() },
    parts.map((part) => h("span", { class: "grammar-line__part" }, part)),
  );
}
