import { State } from "../laf/index.js";

export const PAGES = ["home", "words", "practice"];

/** "#/practice" -> "practice". Unknown or empty hashes fall back to the first page. */
function pageOf(hash) {
  const page = hash.replace(/^#\/?/, "");
  return PAGES.includes(page) ? page : PAGES[0];
}

/**
 * Presentation model of the navigation. The current page follows the URL hash,
 * so a reload stays on the same page.
 * @param {string} hash the initial `location.hash`
 */
export function createNavModel(hash = "") {
  const page = new State(pageOf(hash));

  /** Call on `hashchange`. */
  function sync(nextHash) {
    page.update(pageOf(nextHash));
  }

  const isActive = (name) => page.subscribe() === name;

  return { page, sync, isActive };
}
