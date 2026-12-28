import { h } from "../../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("LetterIndex.css", import.meta.url);

/** where on the screen a letter group starts to count as the one the list is at: the upper third */
const LINE = 1 / 3;

/** scrolls to the group of a letter (see Group in VociList.js) and shows its first words */
function scrollTo(letter) {
  const group = document.getElementById(`voci-group-${letter}`);
  if (!group) return;
  group.scrollIntoView({ block: "start" });
  const words = group.querySelector(".voci-list__words");
  if (words) words.scrollTop = 0;
}

/** tells the index where the letter groups of its list are on the screen */
function report(index, nav) {
  const list = nav.closest(".voci-list");
  if (!list) return;
  const positions = [...list.querySelectorAll(".voci-list__group")].map((group) => {
    const { top, bottom } = group.getBoundingClientRect();
    return { key: group.dataset.key, top, bottom };
  });
  index.follow(positions, window.innerHeight * LINE, window.innerHeight);
}

/**
 * the alphabet stacked beside a list grouped by letter, see LetterIndexModel.js: it stays on the screen while the
 * list scrolls, marks the letter the list is at and jumps to a letter on click; letters without words are greyed
 */
export function LetterIndex({ index }) {
  let nav = null;
  let frame = 0;
  // after a scroll, or once the groups changed, find the letter the list is at
  const later = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => nav?.isConnected && report(index, nav));
  };
  const onScroll = () => {
    if (nav && !nav.isConnected) {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      return;
    }
    later();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

  nav = h(
    "nav",
    { class: "letter-index", "aria-label": "Jump to letter", hidden: () => !index.shown() },
    () => {
      const letters = index.letters();
      later();
      return letters.map(({ letter, hasWords }) =>
        h(
          "button",
          {
            type: "button",
            class: "letter-index__letter",
            disabled: !hasWords,
            "aria-current": () => (index.isCurrent(letter) ? "true" : null),
            "aria-label": hasWords ? `Jump to ${letter}` : `${letter}, no words`,
            onClick: () => {
              index.jumpTo(letter);
              scrollTo(letter);
            },
          },
          letter,
        ),
      );
    },
  ).render();
  return h(null, {}, nav);
}
