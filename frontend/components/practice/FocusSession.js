import { Effect, h } from "../../laf/index.js";
import { Icon } from "../shared/Icon.js";
import { TranslationText } from "../shared/TranslationText.js";
import { linkCSS } from "../shared/util.js";
import {
  EditButton,
  Examples,
  FormsButton,
  Grammar,
  ipa,
  MainTranslation,
  OtherSenses,
  pos,
  PromptToggle,
  SenseExample,
  senseLabel,
  ShuffleButton,
  Word,
  WordOrSentence,
} from "./CardParts.js";
import { PhraseCard } from "./PhraseCard.js";
import { ANSWERS } from "./PracticeAnswers.js";
import { SceneCard } from "./SceneCard.js";
import { listenForKeys } from "./sessionKeys.js";

linkCSS("FocusSession.css", import.meta.url);

/** more about the Finnish of a word: how it is said, what it is and its forms */
const FinnishInfo = ({ model }) =>
  h(
    null,
    {},
    h("p", { class: "practice__word-info" }, () => [ipa(model), pos(model)]),
    h(Grammar, { model }),
  );

/** more about the meaning of a word: its second, third, ... translation and its other senses */
const TranslationInfo = ({ model }) =>
  h(
    null,
    {},
    h("ol", { class: "practice__others", start: 2 }, () =>
      model.currentOtherTranslations().map((translation) => h("li", {}, h(TranslationText, { translation }))),
    ),
    h(OtherSenses, { model }),
  );

/** says that there is nothing to add, so swiping up does not seem broken */
const NoInfo = ({ focus }) =>
  h("p", { class: "practice__hint focus__no-info" }, () =>
    focus.lacksInfo() && "Nothing more saved about this word. Add it with Edit word.",
  );

/**
 * Only the word and, once turned, its translation below a line, or the other way round. Swiping up adds the rest
 * about the word, each part on the side it belongs to.
 */
function FocusWord({ model, focus }) {
  const info = (part) => h("div", { class: "focus__info" }, () => focus.detailsOpen() && h(part, { model, focus }));
  const finnish = (text) => [h(text, { model }), info(FinnishInfo)];
  const translation = () => [h(MainTranslation, { model }), info(TranslationInfo)];
  const asksFinnish = model.asksFinnish();
  return h(
    "div",
    { class: `practice__card${asksFinnish ? " practice__card--translation-first" : ""}` },
    ...(asksFinnish ? translation() : finnish(WordOrSentence)),
    h("p", { class: "practice__word-info" }, () => senseLabel(model)),
    h(SenseExample, { model }),
    () =>
      model.revealed.subscribe() && [
        h("hr", { class: "focus__divider" }),
        ...(asksFinnish ? finnish(Word) : translation()),
        info(Examples),
        info(NoInfo),
      ],
  );
}

/** the buttons that come with the details, below the card: for the word, and for the session */
const Controls = ({ model }) =>
  h(
    "div",
    { id: "focus-controls", class: "focus__controls" },
    () => model.currentKind() === "word" && [h(FormsButton, { model }), h(EditButton, { model })],
    () => model.choosesPrompt() && h(PromptToggle, { model }),
    h(ShuffleButton, { model }),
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
      if (model.currentKind() === "word") return h(FocusWord, { model, focus });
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
  // details may not fit on a small screen: then up and down scroll the card, and the arrow hides them
  new Effect(() => {
    const open = focus.detailsOpen();
    if (focus.scrolls()) return; // scrolls anyway, and keeps its place
    queueMicrotask(() => {
      const overflows = open && card.scrollHeight > card.clientHeight;
      card.toggleAttribute("data-overflows", overflows);
      if (!open) card.scrollTop = 0;
    });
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
            "aria-controls": "focus-controls",
            onClick: focus.toggleDetails,
          },
          h(Icon, { name: "chevron", class: "focus__more-icon" }),
        ),
        // a reactive child must sit directly in an element
        h("div", {}, () => focus.detailsOpen() && h(Controls, { model })),
      ],
    ),
  ).render();
  listenForKeys(session, model, focus.press);
  return h(null, {}, session);
}
