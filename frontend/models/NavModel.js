import { State } from "../laf/index.js";

export const PAGES = ["home", "words", "phrases", "lists", "practice", "grammar", "feedback", "profile"];

/** the pages behind the More menu instead of their own nav link */
const MENU_PAGES = ["words", "phrases", "lists", "grammar", "feedback"];

/** the verb groups, as the More menu and the grammar page list them */
export const VERB_GROUP_NUMBERS = [1, 2, 3, 4, 5, 6];

/** "#/grammar/verbs/3" */
const GRAMMAR_VERBS = /^grammar\/verbs(?:\/([^/]*))?$/;

/** "3" -> 3. Missing or invalid numbers fall back to the first group. */
function groupOf(text) {
  const group = Number(text);
  return Number.isInteger(group) && VERB_GROUP_NUMBERS.includes(group) ? group : 1;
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

  /** the More menu: a dropdown on a desktop, an overlay on a phone */
  const menuOpen = new State(false);

  /** Call on `hashchange`. Navigating closes the menu. */
  function sync(nextHash) {
    const route = routeOf(nextHash);
    page.update(route.page);
    selectedGroup.update(route.group);
    menuOpen.update(false);
  }

  const isActive = (name) => page.subscribe() === name;

  /** the verb group shown on the grammar page, 1–6 */
  const group = () => selectedGroup.subscribe();

  /** whether the link to verb group `number` leads to the current page */
  const isGroupActive = (number) => isActive("grammar") && group() === number;

  /** whether the current page is one of the More menu, so More is shown as active */
  const inMenu = () => MENU_PAGES.includes(page.subscribe());

  const toggleMenu = () => menuOpen.update(!menuOpen.peek());
  const closeMenu = () => menuOpen.update(false);

  return { page, sync, isActive, group, isGroupActive, menuOpen, inMenu, toggleMenu, closeMenu };
}
