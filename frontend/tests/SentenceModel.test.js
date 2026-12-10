import { test } from "node:test";
import assert from "node:assert/strict";
import { createSentenceModel } from "../models/SentenceModel.js";

const SENTENCE = {
  sentence: "Koira juo vettä.",
  translation: "The dog drinks water.",
  words: ["koira", "juoda", "vesi"],
};

function fakeService(calls = [], answer = async () => SENTENCE) {
  return {
    generateSentence: async (lang, levels) => {
      calls.push([lang, levels]);
      return answer();
    },
  };
}

function failingWith(status) {
  return async () => {
    const error = new Error(`Request failed: ${status}`);
    error.status = status;
    throw error;
  };
}

test("all levels are selected by default", () => {
  const model = createSentenceModel(fakeService(), () => true);
  assert.deepEqual(model.levels.peek(), [1, 2, 3, 4]);
  assert.equal(model.isSelected(3), true);
  assert.equal(model.canGenerate(), true);
});

test("start opens the sentence practice and writes a sentence from the selected levels", async () => {
  const calls = [];
  const model = createSentenceModel(fakeService(calls), () => true);

  await model.start();

  assert.equal(model.open.peek(), true);
  assert.deepEqual(calls, [["fi", [1, 2, 3, 4]]]);
  assert.deepEqual(model.sentence.peek(), SENTENCE);
  assert.equal(model.revealed.peek(), false);
  assert.equal(model.loading.peek(), false);
});

test("start does nothing without AI features", async () => {
  const calls = [];
  const model = createSentenceModel(fakeService(calls), () => false);

  await model.start();

  assert.equal(model.available(), false);
  assert.equal(model.open.peek(), false);
  assert.deepEqual(calls, []);
});

test("toggleLevel deselects and reselects a level, keeping the levels sorted", async () => {
  const calls = [];
  const model = createSentenceModel(fakeService(calls), () => true);

  model.toggleLevel(1);
  model.toggleLevel(3);
  assert.deepEqual(model.levels.peek(), [2, 4]);
  model.toggleLevel(1);
  assert.deepEqual(model.levels.peek(), [1, 2, 4]);

  await model.start();
  assert.deepEqual(calls, [["fi", [1, 2, 4]]]);
});

test("next does nothing without a selected level", async () => {
  const calls = [];
  const model = createSentenceModel(fakeService(calls), () => true);
  [1, 2, 3, 4].forEach(model.toggleLevel);

  assert.equal(model.canGenerate(), false);
  await model.next();
  assert.deepEqual(calls, []);
});

test("reveal shows the translation until the next sentence", async () => {
  const model = createSentenceModel(fakeService(), () => true);
  await model.start();

  model.reveal();
  assert.equal(model.revealed.peek(), true);

  await model.next();
  assert.equal(model.revealed.peek(), false);
});

test("errors are shown with a message for the status", async () => {
  for (const [status, message] of [
    [403, "AI features are not enabled for your account."],
    [422, "You have no words at the chosen levels."],
    [429, "You have used up today's AI requests. Try again tomorrow."],
    [502, "The AI could not write a sentence. Try again."],
    [503, "AI features are switched off on this server."],
    [500, "Request failed: 500"],
  ]) {
    const model = createSentenceModel(fakeService([], failingWith(status)), () => true);
    await model.start();
    assert.equal(model.error.peek(), message);
    assert.equal(model.sentence.peek(), null);
    assert.equal(model.loading.peek(), false);
  }
});

test("a sentence arriving after close is dropped", async () => {
  let resolve;
  const model = createSentenceModel(
    fakeService([], () => new Promise((r) => (resolve = r))),
    () => true,
  );
  const started = model.start();

  model.close();
  resolve(SENTENCE);
  await started;

  assert.equal(model.open.peek(), false);
  assert.equal(model.sentence.peek(), null);
  assert.equal(model.loading.peek(), false);
});

test("close keeps the chosen levels, clear resets them", async () => {
  const model = createSentenceModel(fakeService(), () => true);
  model.toggleLevel(1);
  await model.start();

  model.close();
  assert.equal(model.open.peek(), false);
  assert.deepEqual(model.levels.peek(), [2, 3, 4]);

  model.clear();
  assert.deepEqual(model.levels.peek(), [1, 2, 3, 4]);
});
