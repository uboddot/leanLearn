/** whether a key press is meant for something other than the card: typing, a shortcut, a focused control */
const meantForElse = (event) =>
  event.defaultPrevented ||
  event.repeat ||
  event.ctrlKey ||
  event.altKey ||
  event.metaKey ||
  Boolean(event.target.closest?.("input, textarea, select, [contenteditable]")) ||
  ((event.key === "Enter" || event.key === " ") && Boolean(event.target.closest?.("button, a")));

/**
 * Practicing without the mouse: keys go to press(). The view is built anew for every card, so a listener whose
 * session left the page removes itself and leaves the key to the current one.
 * @param {HTMLElement} session the rendered session
 * @param {ReturnType<import("../../models/PracticeModel.js").createPracticeModel>} model
 * @param {(key: string) => boolean} press whether the key did something
 */
export function listenForKeys(session, model, press) {
  const onKey = (event) => {
    if (!session.isConnected) {
      document.removeEventListener("keydown", onKey);
      return;
    }
    if (meantForElse(event) || model.edit.editing.peek() || model.shownForms()) return;
    if (press(event.key)) event.preventDefault();
  };
  document.addEventListener("keydown", onKey);
}
