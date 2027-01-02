import { State } from "../laf/index.js";

/** as much as the backend accepts */
export const MAX_MESSAGE_LENGTH = 2000;

/** what a feedback can be about, as the form and the admin's inbox name it */
export const FEEDBACK_TYPES = [
  { value: "BUG", label: "Bug" },
  { value: "ISSUE", label: "Other issue" },
  { value: "FEATURE", label: "Feature idea" },
  { value: "GENERAL", label: "General feedback" },
];

const MESSAGES = {
  400: "Please write a message of at most 2000 characters.",
  401: "Your login has expired. Log in again to send this.",
};

/**
 * Presentation model of the feedback form, a dialog for logged in users.
 * @param {{sendFeedback: (feedback: {type: string, message: string}) => Promise<void>}} service
 * @param {() => void} [onSent] called after each feedback that was sent
 */
export function createFeedbackModel(service, onSent = () => {}) {
  const open = new State(false);
  const type = new State(FEEDBACK_TYPES[0].value);
  const message = new State("");
  const busy = new State(false);
  const sent = new State(false); // shows the thank you instead of the form
  const error = new State(null);
  let latest = 0; // an answer that arrives after the dialog was closed is ignored

  const canSend = () => !busy.subscribe() && message.subscribe().trim() !== "";

  /** Opens the form. What was typed before closing it is still there, unless it was sent. */
  function show() {
    sent.update(false);
    error.update(null);
    open.update(true);
  }

  function close() {
    latest++;
    busy.update(false);
    open.update(false);
  }

  async function send() {
    if (!canSend()) return;
    const request = ++latest;
    const typed = message.peek();
    busy.update(true);
    error.update(null);
    try {
      await service.sendFeedback({ type: type.peek(), message: typed.trim() });
      // the dialog may have been closed and opened again for something new
      if (message.peek() === typed) message.update("");
      if (request === latest) sent.update(true);
      onSent();
    } catch (e) {
      if (request === latest) error.update(MESSAGES[e.status] ?? `The feedback could not be sent. ${e.message}`);
    } finally {
      if (request === latest) busy.update(false);
    }
  }

  /** Call on login and logout: the next person must not see what was typed. */
  function clear() {
    close();
    type.update(FEEDBACK_TYPES[0].value);
    message.update("");
    sent.update(false);
    error.update(null);
  }

  return { open, type, message, busy, sent, error, canSend, show, close, send, clear };
}
