import { test } from "node:test";
import assert from "node:assert/strict";
import { State } from "../laf/index.js";
import { createFocusModel, SWIPE_DISTANCE } from "../models/FocusModel.js";
import { createPracticeModel, REDOS_TO_BUMP_DOWN } from "../models/PracticeModel.js";

const words = [
  { id: "1", original: "talo", translations: [{ text: "house" }], level: 1 },
  { id: "2", original: "kissa", translations: [{ text: "cat" }], level: 1 },
];
const phrase = { id: "p1", title: null, level: 1, lines: [{ speaker: null, text: "Hei!", translation: "Hi!" }] };
const scene = {
  id: "s1",
  title: "Shop",
  level: 1,
  lines: [
    { speaker: "A", text: "Hei!", translation: "Hi!" },
    { speaker: "B", text: "Moi!", translation: "Hello!" },
  ],
};
const FAR = SWIPE_DISTANCE + 10;

/** a running session of level 1 in focus mode; calls lists the answers sent to the server */
async function setup({ items = words, phrases = [], levelsOff = false, save, enabled = true, phone = true } = {}) {
  const calls = [];
  const practiceItem = (all) => async (id, result) => {
    calls.push([id, result]);
    await save?.();
    return all.find((item) => item.id === id);
  };
  const practice = createPracticeModel(
    { getVocis: async () => items, practiceVoci: practiceItem(items) },
    {},
    (list) => [...list],
    () => 0,
    undefined,
    { getPhrases: async () => phrases, practicePhrase: practiceItem(phrases) },
    0,
  );
  const isPhone = new State(phone);
  const focus = createFocusModel(practice, () => enabled, () => isPhone.subscribe(), 0);
  await practice.load();
  if (phrases.length > 0) practice.setSource("phrases");
  if (levelsOff) practice.toggleProgression();
  practice.start(1);
  practice.acknowledgeLevelsOff();
  return { practice, focus, calls, isPhone };
}

/** a finger going down, moving by dx, dy and lifting */
async function gesture(focus, dx, dy) {
  focus.dragStart(100, 300);
  focus.dragMove(100 + dx / 2, 300 + dy / 2);
  await focus.dragEnd(100 + dx, 300 + dy);
}

test("is active only for a running session, on a phone, with the setting on", async () => {
  const { practice, focus, isPhone } = await setup();
  assert.equal(focus.active(), true);
  isPhone.update(false);
  assert.equal(focus.active(), false);
  isPhone.update(true);
  practice.back();
  assert.equal(focus.active(), false);
  assert.equal((await setup({ enabled: false })).focus.active(), false);
});

test("a tap turns the card, a trembling finger still taps, a second tap does nothing", async () => {
  const { practice, focus, calls } = await setup();
  await gesture(focus, 4, -5);
  assert.equal(practice.revealed.peek(), true);
  await gesture(focus, 0, 0);
  assert.equal(practice.revealed.peek(), true);
  assert.equal(practice.current().id, "1");
  assert.deepEqual(calls, []);
});

test("a card that is not turned springs back from a swipe in any direction", async () => {
  const { practice, focus, calls } = await setup();
  for (const [dx, dy] of [[FAR, 0], [-FAR, 0], [0, -FAR], [0, FAR]]) await gesture(focus, dx, dy);
  assert.equal(practice.current().id, "1");
  assert.equal(practice.revealed.peek(), false);
  assert.equal(focus.detailsOpen(), false);
  assert.deepEqual(focus.offset(), { x: 0, y: 0 });
  assert.deepEqual(calls, []);
});

test("right knew it, left redoes", async () => {
  const { practice, focus, calls } = await setup();
  focus.tap();
  await gesture(focus, FAR, 20);
  assert.deepEqual(calls, [["1", "KNOWN"]]);
  assert.equal(practice.current().id, "2");
  assert.equal(practice.revealed.peek(), false);
  focus.tap();
  await gesture(focus, -FAR, 20);
  assert.equal(calls.length, 1, "a redo stays in the session");
  assert.equal(practice.results.peek().REDO, 1);
});

test("a short or cancelled swipe answers nothing", async () => {
  const { practice, focus, calls } = await setup();
  focus.tap();
  await gesture(focus, SWIPE_DISTANCE - 1, 0);
  focus.dragStart(0, 0);
  focus.dragMove(FAR, 0);
  focus.dragCancel();
  await focus.dragEnd(FAR, 0);
  assert.deepEqual(calls, []);
  assert.equal(practice.current().id, "1");
  assert.deepEqual(focus.offset(), { x: 0, y: 0 });
});

test("the card follows the finger along one axis and names its answer, ready once far enough", async () => {
  const { focus } = await setup();
  focus.tap();
  assert.equal(focus.swipingTo(), null);
  focus.dragStart(0, 0);
  focus.dragMove(-20, 5);
  assert.deepEqual(focus.swipingTo(), { side: "left", answer: "REDO", ready: false });
  focus.dragMove(FAR, 200);
  assert.deepEqual(focus.offset(), { x: FAR, y: 0 });
  assert.deepEqual(focus.swipingTo(), { side: "right", answer: "KNOWN", ready: true });
});

test("after enough redos left bumps the card down", async () => {
  const { practice, focus, calls } = await setup({ items: [words[0]] });
  for (let i = 0; i < REDOS_TO_BUMP_DOWN; i++) {
    assert.equal(focus.leftAnswer(), "REDO");
    focus.tap();
    await gesture(focus, -FAR, 0);
  }
  assert.equal(focus.leftAnswer(), "RESET");
  focus.tap();
  await gesture(focus, -FAR, 0);
  assert.deepEqual(calls, [["1", "RESET"]]);
  assert.equal(practice.phase(), "done");
});

test("with levels off right is done and left always redoes", async () => {
  const { practice, focus, calls } = await setup({ items: [words[0]], levelsOff: true });
  for (let i = 0; i <= REDOS_TO_BUMP_DOWN; i++) {
    focus.tap();
    await gesture(focus, -FAR, 0);
  }
  assert.equal(focus.leftAnswer(), "REDO");
  focus.tap();
  await gesture(focus, FAR, 0);
  assert.equal(practice.results.peek().DONE, 1);
  assert.deepEqual(calls, []);
});

test("up shows the details, down hides them, and the next card starts without", async () => {
  const { focus } = await setup();
  focus.tap();
  await gesture(focus, 0, -FAR);
  assert.equal(focus.detailsOpen(), true);
  await gesture(focus, 0, FAR);
  assert.equal(focus.detailsOpen(), false);
  focus.toggleDetails();
  assert.equal(focus.detailsOpen(), true);
  await gesture(focus, FAR, 0);
  assert.equal(focus.detailsOpen(), false);
  focus.press(" ");
  assert.equal(focus.detailsOpen(), false, "also when turned with a key");
});

test("knows when nothing but the translation of a word is saved", async () => {
  const plain = { ...words[0], id: "9" };
  const lacks = async (items) => (await setup({ items })).focus.lacksInfo();
  assert.equal(await lacks([plain]), true);
  assert.equal(await lacks([{ ...plain, ipa: "/ˈtɑlo/" }]), false);
  assert.equal(await lacks([{ ...plain, pos: "noun" }]), false);
  assert.equal(await lacks([{ ...plain, examples: ["Talo on iso."] }]), false);
  assert.equal(await lacks([{ ...plain, translations: [{ text: "house" }, { text: "building" }] }]), false);
  assert.equal((await setup({ phrases: [phrase] })).focus.lacksInfo(), false, "not for a phrase");
});

test("a failed save brings the card back", async () => {
  const { practice, focus } = await setup({
    save: async () => {
      throw new Error("offline");
    },
  });
  focus.tap();
  const swiped = gesture(focus, FAR, 0);
  assert.equal(focus.leavingTo(), "right");
  await swiped;
  assert.equal(focus.leavingTo(), null);
  assert.equal(practice.error.peek(), "offline");
  assert.equal(practice.current().id, "1");
  assert.equal(practice.revealed.peek(), true);
});

test("while a card flies out other gestures are ignored, and closing the session drops the answer", async () => {
  const { practice, focus, calls } = await setup();
  focus.tap();
  const swiped = focus.swipe("right");
  await focus.swipe("left");
  focus.dragStart(0, 0);
  assert.equal(focus.dragging(), false);
  assert.equal(focus.press("ArrowLeft"), false);
  practice.back();
  await swiped;
  assert.deepEqual(calls, []);
});

test("a phrase is turned and swiped like a word", async () => {
  const { focus, calls } = await setup({ phrases: [phrase] });
  assert.equal(focus.scrolls(), false);
  focus.tap();
  await gesture(focus, FAR, 0);
  assert.deepEqual(calls, [["p1", "KNOWN"]]);
});

test("a scene is played by tapping once a role is picked, then swiped", async () => {
  const { practice, focus, calls } = await setup({ phrases: [scene] });
  assert.equal(focus.scrolls(), true);
  const play = practice.currentScene();
  focus.tap();
  assert.equal(play.phase(), "role", "the role is picked with the buttons");
  play.begin();
  focus.tap(); // past the partner's turn
  assert.equal(play.awaitsReveal(), true);
  focus.tap(); // reveals the own turn
  assert.equal(play.awaitsReveal(), false);
  assert.equal(practice.revealed.peek(), false);
  focus.tap();
  assert.equal(practice.revealed.peek(), true);
  await gesture(focus, 0, -FAR);
  assert.equal(focus.detailsOpen(), false, "up and down scroll a scene");
  await gesture(focus, FAR, 0);
  assert.deepEqual(calls, [["s1", "KNOWN"]]);
});
