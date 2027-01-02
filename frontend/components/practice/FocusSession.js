import { Effect, h } from "../../laf/index.js";
import { Icon } from "../shared/Icon.js";
import { TranslationText } from "../shared/TranslationText.js";
import { linkCSS } from "../shared/util.js";
import {
  FormsButton,
  Grammar,
  ipa,
  MainTranslation,
  pos,
  PromptToggle,
  SenseExample,
  senseLabel,
  ShuffleButton,
  Word,
  WordDetails,
  WordOrSentence,
} from "./CardParts.js";
import { PhraseCard } from "./PhraseCard.js";
import { ANSWERS } from "./PracticeAnswers.js";
import { SceneCard } from "./SceneCard.js";
import { listenForKeys } from "./sessionKeys.js";

linkCSS("FocusSession.css", import.meta.url);

/** only the word and, once turned, its translation below a line, or the other way round */
function FocusWord({ model }) {
  const [shown, asked] = model.asksFinnish() ? [MainTranslation, Word] : [WordOrSentence, MainTranslation];
  return h(
    "div",
    { class: () => `practice__card${model.asksFinnish() ? " practice__card--translation-first" : ""}` },
    h(shown, { model }),
    h("p", { class: "practice__word-info" }, () => senseLabel(model)),
    h(SenseExample, { model }),
    () => model.revealed.subscribe() && [h("hr", { class: "focus__divider" }), h(asked, { model })],
  );
}

/** what swiping up shows: the rest about a word, and the controls of the session */
const Details = ({ model }) =>
  h(
    "div",
    { id: "focus-details", class: "focus__details" },
    () =>
      model.currentKind() === "word" && [
        h("p", { class: "practice__word-info" }, () => [ipa(model), pos(model)]),
        h(Grammar, { model }),
        h("ol", { class: "practice__others", start: 2 }, () =>
          model.currentOtherTranslations().map((translation) => h("li", {}, h(TranslationText, { translation }))),
        ),
        h(FormsButton, { model }),
        h(WordDetails, { model }),
      ],
    h(
      "div",
      { class: "focus__controls" },
      () => model.choosesPrompt() && h(PromptToggle, { model }),
      h(ShuffleButton, { model }),
    ),
  );

/** the same as the gestures, for screen readers and switch controls */
const HiddenActions = ({ model, focus }) =>
  h("div", { class: "visually-hidden" }, () =>
    model.revealed.subscribe()
      ? ["left", "right"].map((side) =>
          h(
            "button",
            { type: "button", onClick: () => focus.swipe(side) },
            () => ANSWERS[side === "left" ? focus.leftAnswer() : focus.rightAnswer()].label,
          ),
        )
      : h("button", { type: "button", onClick: focus.tap }, "Turn the card"),
  );

/** The card under the finger. Its offset changes with every move, so it goes to the CSS as custom properties. */
function SwipeCard({ model, focus }) {
  const card = h(
    "div",
    {
      class: () =>
        ["focus__card", focus.dragging() && "focus__card--dragging", focus.scrolls() && "focus__card--scrolls"]
          .filter(Boolean)
          .join(" "),
      "data-leaving": focus.leavingTo,
      // a button on the card, like the role of a scene, is not a tap on the card
      onPointerdown: (e) => {
        if (!e.isPrimary || e.target.closest("button")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        focus.dragStart(e.clientX, e.clientY);
      },
      onPointermove: (e) => e.isPrimary && focus.dragMove(e.clientX, e.clientY),
      onPointerup: (e) => e.isPrimary && focus.dragEnd(e.clientX, e.clientY),
      onPointercancel: focus.dragCancel,
    },
    () => {
      if (model.currentKind() === "word") return h(FocusWord, { model });
      return h(model.currentIsScene() ? SceneCard : PhraseCard, { model, swiped: true });
    },
    () => {
      const to = focus.swipingTo();
      return (
        to &&
        h(
          "span",
          {
            class: `focus__answer focus__answer--${to.side}${to.ready ? " focus__answer--ready" : ""}`,
            "aria-hidden": "true",
          },
          ANSWERS[to.answer].label,
        )
      );
    },
  ).render();

  new Effect(() => {
    const { x, y } = focus.offset();
    card.style.setProperty("--drag-x", `${x}px`);
    card.style.setProperty("--drag-y", `${y}px`);
  });
  // a scene grows downwards: keep its newest turn in view
  new Effect(() => {
    const turns = model.currentScene()?.turns() ?? [];
    if (turns.length > 0) queueMicrotask(() => card.scrollTo({ top: card.scrollHeight }));
  });
  return h(null, {}, card);
}

/** a session in focus mode: the whole screen is the card, answered by swiping, see FocusModel.js */
export function FocusSession({ model, focus }) {
  const session = h(
    "div",
    { class: "focus" },
    h(
      "div",
      { class: "focus__head" },
      h("progress", {
        class: "practice__bar practice__bar--done focus__progress",
        "aria-label": "Cards done",
        max: () => Math.max(model.tally().total, 1),
        value: () => model.tally().done,
      }),
      h("button", { type: "button", class: "focus__close", "aria-label": "Stop practicing", onClick: model.back }, "×"),
    ),
    () => model.error.subscribe() && h("p", { class: "practice__error", role: "alert" }, model.error),
    h(SwipeCard, { model, focus }),
    h(HiddenActions, { model, focus }),
    h("div", { class: "focus__foot" }, () =>
      model.revealed.subscribe() && [
        h(
          "button",
          {
            type: "button",
            class: "focus__more",
            "aria-label": () => (focus.detailsOpen() ? "Hide details" : "Show details"),
            "aria-expanded": () => String(focus.detailsOpen()),
            "aria-controls": "focus-details",
            onClick: focus.toggleDetails,
          },
          h(Icon, { name: "chevron", class: "focus__more-icon" }),
        ),
        // a reactive child must sit directly in an element
        h("div", {}, () => focus.detailsOpen() && h(Details, { model })),
      ],
    ),
  ).render();
  listenForKeys(session, model, focus.press);
  return h(null, {}, session);
}
