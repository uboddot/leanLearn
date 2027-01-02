import { State } from "../laf/index.js";

/** how far a finger moves, in px, before it is a drag along one axis and no longer a tap */
const DRAG_START = 10;
/** how far a drag must go, in px, to count when the finger lifts; a shorter one springs back */
export const SWIPE_DISTANCE = 64;
/** how long a swiped card flies out before its answer is given */
const LEAVE_MS = 160;

const NO_OFFSET = { x: 0, y: 0 };

/**
 * Presentation model of focus mode: a running practice session on a phone without distractions. A tap turns the
 * card, a swipe answers it: right knew it, left redo. Once a card was redone often enough to be bumped down, left
 * does that instead. Up shows the details of the card, down hides them. Only a turned card can be swiped, any other
 * springs back. On a scene a tap plays the next step of the role play until its end turns the card.
 *
 * The session itself stays in the PracticeModel; this one only translates gestures into its actions.
 * @param {ReturnType<import("./PracticeModel.js").createPracticeModel>} practice
 * @param {() => boolean} isEnabled whether the user has focus mode switched on; may subscribe to a State
 * @param {() => boolean} isPhone whether the app runs on a phone; may subscribe to a State
 * @param {number} leaveDelay ms a swiped card flies out before its answer is given; for tests
 */
export function createFocusModel(practice, isEnabled, isPhone, leaveDelay = LEAVE_MS) {
  const drag = new State(null); // {axis: "x" | "y" | null, dx, dy} while a finger is down, else null
  const leaving = new State(null); // "left" | "right" while a swiped card flies out and its answer is saved
  const details = new State(false);
  let from = null; // where the finger went down

  const active = () => isEnabled() && isPhone() && practice.phase() === "practice";

  const rightAnswer = () => (practice.answers().includes("KNOWN") ? "KNOWN" : "DONE");
  const leftAnswer = () => (practice.answers().includes("RESET") ? "RESET" : "REDO");
  const answerOf = (side) => (side === "left" ? leftAnswer() : rightAnswer());

  /** whether the card may be longer than the screen, so moving up and down scrolls it instead of showing details */
  const scrolls = () => practice.currentLines().length > 1;
  /** only a turned card has details, so the next card starts without them */
  const detailsOpen = () => details.subscribe() && practice.revealed.subscribe();
  /** whether the current card is a word about which nothing but its main translation is saved */
  const lacksInfo = () =>
    practice.currentKind() === "word" &&
    !practice.current().ipa &&
    [
      practice.currentPos(),
      practice.currentGrammar(),
      practice.currentOtherTranslations(),
      practice.currentOtherSenses(),
      practice.currentExamples(),
    ].every((info) => info.length === 0);
  const dragging = () => drag.subscribe() !== null;

  /** where the card flies out to; null once the next card is there, which is not turned yet */
  const leavingTo = () => (practice.revealed.subscribe() ? leaving.subscribe() : null);

  /** how far the finger has moved the card, in px */
  const offset = () => {
    const now = drag.subscribe();
    if (now?.axis === "x") return { x: now.dx, y: 0 };
    if (now?.axis === "y") return { x: 0, y: now.dy };
    return NO_OFFSET;
  };

  /**
   * The answer the card is being swiped to, shown on it; ready once lifting the finger gives it.
   * @returns {{side: "left" | "right", answer: string, ready: boolean} | null}
   */
  const swipingTo = () => {
    if (!practice.revealed.subscribe()) return null;
    const out = leavingTo();
    if (out) return { side: out, answer: answerOf(out), ready: true };
    const { x } = offset();
    if (x === 0) return null;
    const side = x < 0 ? "left" : "right";
    return { side, answer: answerOf(side), ready: Math.abs(x) >= SWIPE_DISTANCE };
  };

  const blocked = () => leaving.peek() !== null || practice.busy.peek() || practice.pressed.peek() !== null;

  /** turns the card, or plays the next step of a scene that has started; nothing on a turned card */
  function tap() {
    if (blocked() || practice.revealed.peek()) return;
    details.update(false);
    const scene = practice.currentScene();
    if (!scene) practice.reveal();
    else if (scene.awaitsReveal()) scene.revealTurn();
    else scene.next();
  }

  /**
   * Answers a turned card: it flies out, then the answer is given. If saving fails the card comes back.
   * @param {"left" | "right"} side
   */
  async function swipe(side) {
    if (blocked() || !practice.revealed.peek()) return;
    const answer = answerOf(side);
    const card = practice.current();
    leaving.update(side);
    await new Promise((resolve) => setTimeout(resolve, leaveDelay));
    try {
      // the session may have been closed, or its card replaced, meanwhile
      if (practice.current() === card) await practice.answer(answer);
    } finally {
      leaving.update(null);
    }
  }

  function toggleDetails() {
    if (practice.revealed.peek()) details.update(!details.peek());
  }

  function dragStart(x, y) {
    if (blocked()) return;
    from = { x, y };
    drag.update({ axis: null, dx: 0, dy: 0 });
  }

  function dragMove(x, y) {
    const now = drag.peek();
    if (!now) return;
    const dx = x - from.x;
    const dy = y - from.y;
    let { axis } = now;
    // the first clear movement decides the axis for the whole drag
    if (!axis && Math.hypot(dx, dy) >= DRAG_START) axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
    drag.update({ axis, dx, dy });
  }

  /** The finger lifts: a tap, a swipe, or too short a drag, which springs back. Resolves once an answer is given. */
  async function dragEnd(x, y) {
    dragMove(x, y);
    const end = drag.peek();
    if (!end) return;
    drag.update(null);
    if (!end.axis) {
      tap();
    } else if (end.axis === "x") {
      if (Math.abs(end.dx) >= SWIPE_DISTANCE) await swipe(end.dx < 0 ? "left" : "right");
    } else if (Math.abs(end.dy) >= SWIPE_DISTANCE && !scrolls() && practice.revealed.peek()) {
      details.update(end.dy < 0);
    }
  }

  /** the browser took the gesture over, e.g. to scroll: the card springs back */
  function dragCancel() {
    drag.update(null);
  }

  /** a key press, see PracticeModel.press(); a card turned with a key starts without details too */
  function press(key) {
    if (leaving.peek() !== null) return false;
    if (!practice.revealed.peek()) details.update(false);
    return practice.press(key);
  }

  return {
    active,
    leftAnswer,
    rightAnswer,
    scrolls,
    detailsOpen,
    lacksInfo,
    dragging,
    leavingTo,
    offset,
    swipingTo,
    tap,
    swipe,
    toggleDetails,
    dragStart,
    dragMove,
    dragEnd,
    dragCancel,
    press,
  };
}
