import { test } from "node:test";
import assert from "node:assert/strict";
import { createSceneModel } from "../models/SceneModel.js";

const cafe = {
  title: "At the café",
  lines: [
    { speaker: "Anna", text: "Yksi kahvi, kiitos.", translation: "One coffee, please." },
    { speaker: "Myyjä", text: "Ole hyvä.", translation: "Here you are." },
    { speaker: "Anna", text: "Kiitos!", translation: "Thanks!" },
  ],
};

/** [speaker, mine, shown] of every turn so far */
const summary = (scene) => scene.turns().map((t) => [t.speaker, t.mine, t.shown]);

test("roles are the distinct speakers in the order they first speak", () => {
  const scene = createSceneModel({
    lines: [
      { speaker: "B", text: "a", translation: "a" },
      { speaker: "A", text: "b", translation: "b" },
      { speaker: "B", text: "c", translation: "c" },
      { speaker: "C", text: "d", translation: "d" },
    ],
  });
  assert.deepEqual(scene.roles(), ["B", "A", "C"]);
});

test("the default role is the second speaker, so the partner opens", () => {
  const scene = createSceneModel(cafe);
  assert.equal(scene.role.peek(), "Myyjä");
  assert.equal(scene.title, "At the café");
});

test("a scene with one speaker defaults to that speaker", () => {
  const scene = createSceneModel({ lines: [{ speaker: "Anna", text: "Moi!", translation: "Hi!" }] });
  assert.equal(scene.role.peek(), "Anna");
});

test("before begin the user picks a role and no turn is shown", () => {
  const scene = createSceneModel(cafe);
  assert.equal(scene.phase(), "role");
  assert.deepEqual(scene.turns(), []);
  assert.equal(scene.current(), null);

  scene.setRole("Anna");
  assert.equal(scene.role.peek(), "Anna");
  scene.setRole("Nobody");
  assert.equal(scene.role.peek(), "Anna");
});

test("the role cannot change once the scene has begun", () => {
  const scene = createSceneModel(cafe);
  scene.begin();
  scene.setRole("Anna");
  assert.equal(scene.role.peek(), "Myyjä");
});

test("a partner turn shows the Finnish at once and moves on with next", () => {
  const scene = createSceneModel(cafe);
  scene.begin();

  assert.equal(scene.phase(), "play");
  assert.deepEqual(scene.current(), {
    index: 0,
    speaker: "Anna",
    text: "Yksi kahvi, kiitos.",
    translation: "One coffee, please.",
    mine: false,
    shown: true,
  });
  assert.equal(scene.awaitsReveal(), false);

  scene.next();
  assert.equal(scene.turn.peek(), 1);
});

test("the user's own turn shows the English until revealTurn shows the Finnish", () => {
  const scene = createSceneModel(cafe);
  scene.begin();
  scene.next();

  assert.deepEqual(summary(scene), [["Anna", false, true], ["Myyjä", true, false]]);
  assert.equal(scene.awaitsReveal(), true);

  scene.next(); // not yet revealed: stays
  assert.equal(scene.turn.peek(), 1);

  scene.revealTurn();
  assert.deepEqual(summary(scene), [["Anna", false, true], ["Myyjä", true, true]]);
  assert.equal(scene.awaitsReveal(), false);

  scene.next();
  assert.equal(scene.turn.peek(), 2);
});

test("a revealed turn of the user stays shown, the next one of theirs starts hidden", () => {
  const scene = createSceneModel(cafe);
  scene.setRole("Anna");
  scene.begin();

  assert.deepEqual(summary(scene), [["Anna", true, false]]);
  scene.revealTurn();
  scene.next();
  scene.next();
  assert.deepEqual(summary(scene), [["Anna", true, true], ["Myyjä", false, true], ["Anna", true, false]]);
});

test("after the last turn the scene is done, shows all turns and calls onDone once", () => {
  let done = 0;
  const scene = createSceneModel(cafe, { onDone: () => done++ });
  scene.begin();
  scene.next();
  scene.revealTurn();
  assert.equal(scene.isLast(), false);
  scene.next();
  assert.equal(scene.isLast(), true);
  assert.equal(done, 0);

  scene.next();

  assert.equal(scene.phase(), "done");
  assert.equal(scene.current(), null);
  assert.equal(scene.awaitsReveal(), false);
  assert.deepEqual(summary(scene), [["Anna", false, true], ["Myyjä", true, true], ["Anna", false, true]]);
  assert.equal(done, 1);

  scene.next();
  scene.revealTurn();
  assert.equal(done, 1);
});

test("onTurn is called once for every turn that becomes current, for speech to hook in", () => {
  const seen = [];
  const scene = createSceneModel(cafe, { onTurn: (turn) => seen.push([turn.index, turn.mine, turn.shown]) });
  scene.next(); // not begun: nothing
  scene.begin();
  scene.begin(); // once only
  scene.next();
  scene.next(); // the user's turn is not revealed: nothing
  scene.revealTurn();
  scene.next();
  scene.next(); // done: onDone, not onTurn

  assert.deepEqual(seen, [[0, false, true], [1, true, false], [2, false, true]]);
});
