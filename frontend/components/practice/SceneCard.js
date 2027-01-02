import { h } from "../../laf/index.js";
import { PracticeAnswers } from "./PracticeAnswers.js";
import { linkCSS } from "../shared/util.js";

linkCSS("SceneCard.css", import.meta.url);

/** the role picker before the scene starts */
function RolePicker({ scene }) {
  return h(
    "div",
    { class: "practice-scene__roles" },
    h("p", { class: "practice-scene__lead" }, "Which part do you play?"),
    h(
      "div",
      { class: "practice__prompt", role: "group", "aria-label": "Your part" },
      scene.roles().map((speaker) =>
        h(
          "button",
          {
            type: "button",
            class: "practice__toggle",
            "aria-pressed": () => String(scene.role.subscribe() === speaker),
            onClick: () => scene.setRole(speaker),
          },
          speaker,
        ),
      ),
    ),
    h("button", { type: "button", class: "button button--accent practice__reveal", onClick: scene.begin }, "Start"),
  );
}

/**
 * One turn as a chat bubble: the partner's on the left in Finnish, the user's own on the right, in English until
 * revealed. The translation of a partner turn follows once the scene is done.
 */
function TurnBubble({ turn, done }) {
  return h(
    "li",
    { class: `practice-scene__turn practice-scene__turn--${turn.mine ? "mine" : "partner"}` },
    h("span", { class: "practice-scene__speaker" }, turn.mine ? `You · ${turn.speaker}` : turn.speaker),
    turn.shown
      ? h("p", { class: "practice-scene__text", lang: "fi" }, turn.text)
      : [
          h("p", { class: "practice-scene__prompt" }, turn.translation),
          h("p", { class: "practice-scene__hint" }, "Say it in Finnish"),
        ],
    turn.shown &&
      (turn.mine || done) &&
      h("p", { class: "practice-scene__translation" }, turn.translation),
  );
}

/** the turns so far and the button for the next step, unless swiped; the answers follow once the scene is done */
function Play({ scene, model, swiped }) {
  return h(
    null,
    {},
    h("ol", { class: "practice-scene__turns" }, () => {
      const done = scene.phase() === "done";
      return scene.turns().map((turn) => h(TurnBubble, { turn, done }));
    }),
    h("div", { class: "practice-scene__actions" }, () => {
      if (swiped) return null;
      if (scene.phase() === "done") return model.revealed.subscribe() && h(PracticeAnswers, { model });
      return scene.awaitsReveal()
        ? h(
            "button",
            { type: "button", class: "button button--accent practice__reveal", onClick: scene.revealTurn },
            "Show Finnish",
          )
        : h(
            "button",
            { type: "button", class: "button button--accent practice__reveal", onClick: scene.next },
            scene.isLast() ? "Finish" : "Continue",
          );
    }),
  );
}

/**
 * the practice card of a scene: a role play turn by turn, then the usual answers for the whole scene. A swiped
 * card, in focus mode, has only the role picker's buttons.
 */
export function SceneCard({ model, swiped = false }) {
  return h("div", { class: "practice__card practice-scene" }, () => {
    const scene = model.currentScene();
    if (!scene) return null;
    return [
      scene.title && h("p", { class: "practice-scene__title" }, scene.title),
      // a reactive child must sit directly in an element
      h("div", { class: "practice-scene__body" }, () =>
        scene.phase() === "role" ? h(RolePicker, { scene }) : h(Play, { scene, model, swiped }),
      ),
    ];
  });
}
