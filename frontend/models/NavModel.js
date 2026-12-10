import { State } from "../laf/index.js";

export const PAGES = ["home", "words", "practice", "grammar"];

/** the verb groups 1–6, as in "#/grammar/verbs/3" */
const GROUPS = 6;
const GRAMMAR_VERBS = /^grammar\/verbs(?:\/([^/]*))?$/;

/** "3" -> 3. Missing or invalid numbers fall back to the first group. */
function groupOf(text) {
  const group = Number(text);
  return Number.isInteger(group) && group >= 1 && group <= GROUPS ? group : 1;
}

/**
 * "#/practice" -> { page: "practice", group: 1 }, "#/grammar/verbs/3" -> { page: "grammar", group: 3 }.
 * Unknown or empty hashes fall back to the first page.
 */
function routeOf(hash) {
  const path = hash.replace(/^#\/?/, "");
  const verbs = GRAMMAR_VERBS.exec(path);
  if (verbs) return { page: "grammar", group: groupOf(verbs[1]) };
  return { page: PAGES.includes(path) && path !== "grammar" ? path : PAGES[0], group: 1 };
}

/**
 * Presentation model of the navigation. The current page follows the URL hash,
 * so a reload stays on the same page.
 * @param {string} hash the initial `location.hash`
 */
export function createNavModel(hash = "") {
  const initial = routeOf(hash);
  const page = new State(initial.page);
  const selectedGroup = new State(initial.group);

  /** Call on `hashchange`. */
  function sync(nextHash) {
    const route = routeOf(nextHash);
    page.update(route.page);
    selectedGroup.update(route.group);
  }

  const isActive = (name) => page.subscribe() === name;

  /** the verb group shown on the grammar page, 1–6 */
  const group = () => selectedGroup.subscribe();

  return { page, sync, isActive, group };
}
