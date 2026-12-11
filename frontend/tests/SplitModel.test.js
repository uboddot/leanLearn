import { test } from "node:test";
import assert from "node:assert/strict";
import { createSplitModel } from "../models/SplitModel.js";

const abc = {
  id: "1",
  original: "abc",
  translations: [{ text: "d" }, { text: "e", note: "a note", labels: ["rare"] }, { text: "f" }],
};

test("open shows the translations with nothing ticked", () => {
  const model = createSplitModel(async () => {});
  model.open(abc);

  assert.equal(model.editing.peek(), abc);
  assert.deepEqual(model.translations(), [
    { text: "d", note: null, labels: "" },
    { text: "e", note: "a note", labels: "rare" },
    { text: "f", note: null, labels: "" },
  ]);
  assert.equal(model.isChosen(0), false);
  assert.equal(model.canSplit(), false);
});

test("canSplit needs at least one ticked and one left", () => {
  const model = createSplitModel(async () => {});
  model.open(abc);

  model.toggle(2);
  assert.equal(model.isChosen(2), true);
  assert.equal(model.canSplit(), true);

  model.toggle(0);
  model.toggle(1);
  assert.equal(model.canSplit(), false); // all would move

  model.toggle(0);
  assert.equal(model.isChosen(0), false);
  assert.equal(model.canSplit(), true);
});

test("save sends the ticked positions in order and closes", async () => {
  const calls = [];
  const model = createSplitModel(async (id, positions) => calls.push([id, positions]));
  model.open(abc);
  model.toggle(2);
  model.toggle(1);

  await model.save();

  assert.deepEqual(calls, [["1", [1, 2]]]);
  assert.equal(model.editing.peek(), null);
  assert.equal(model.busy.peek(), false);
});

test("save does nothing while it cannot split", async () => {
  let called = false;
  const model = createSplitModel(async () => {
    called = true;
  });
  model.open(abc);

  await model.save();

  assert.equal(called, false);
  assert.equal(model.editing.peek(), abc);
});

test("a failed split keeps the dialog open with the error; open clears it and the ticks", async () => {
  const model = createSplitModel(async () => {
    throw new Error("offline");
  });
  model.open(abc);
  model.toggle(1);

  await model.save();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.editing.peek(), abc);
  assert.equal(model.busy.peek(), false);

  model.open(abc);
  assert.equal(model.error.peek(), null);
  assert.equal(model.isChosen(1), false);
});

test("close forgets the word", () => {
  const model = createSplitModel(async () => {});
  model.open(abc);
  model.close();
  assert.equal(model.editing.peek(), null);
  assert.deepEqual(model.translations(), []);
});
