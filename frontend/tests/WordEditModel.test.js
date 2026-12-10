import { test } from "node:test";
import assert from "node:assert/strict";
import { createWordEditor } from "../models/WordEditModel.js";

const danke = { id: "1", original: "danke", translation: "kiitos", level: 3 };

function editor(updateVoci, saved = []) {
  return createWordEditor({ updateVoci }, (updated) => saved.push(updated));
}

test("open fills the inputs with the word, close clears editing and error", () => {
  const model = editor();
  model.open(danke);
  assert.equal(model.editing.peek(), danke);
  assert.equal(model.original.peek(), "danke");
  assert.equal(model.translation.peek(), "kiitos");

  model.error.update("old error");
  model.close();
  assert.equal(model.editing.peek(), null);
  assert.equal(model.error.peek(), null);
});

test("save sends the trimmed text, hands over the result and closes", async () => {
  const calls = [];
  const saved = [];
  const model = editor(async (id, voci) => {
    calls.push([id, voci]);
    return { ...danke, ...voci };
  }, saved);
  model.open(danke);
  model.original.update(" Danke ");
  model.translation.update("kiitos paljon ");

  await model.save();

  assert.deepEqual(calls, [["1", { original: "Danke", translation: "kiitos paljon" }]]);
  assert.deepEqual(saved, [{ ...danke, original: "Danke", translation: "kiitos paljon" }]);
  assert.equal(model.editing.peek(), null);
  assert.equal(model.busy.peek(), false);
});

test("save of an unchanged word closes without a request", async () => {
  let called = false;
  const model = editor(async () => {
    called = true;
  });
  model.open(danke);
  model.original.update(" danke ");

  await model.save();

  assert.equal(called, false);
  assert.equal(model.editing.peek(), null);
});

test("save does nothing when an input is blank", async () => {
  let called = false;
  const model = editor(async () => {
    called = true;
  });
  model.open(danke);
  model.translation.update("  ");

  assert.equal(model.canSave(), false);
  await model.save();

  assert.equal(called, false);
  assert.equal(model.editing.peek(), danke);
});

test("save keeps the editor open and sets error on failure", async () => {
  const saved = [];
  const model = editor(async () => {
    throw new Error("offline");
  }, saved);
  model.open(danke);
  model.original.update("bitte");

  await model.save();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.editing.peek(), danke);
  assert.equal(model.original.peek(), "bitte");
  assert.deepEqual(saved, []);
  assert.equal(model.busy.peek(), false);
});

test("open clears an error from before", async () => {
  const model = editor(async () => {
    throw new Error("offline");
  });
  model.open(danke);
  model.original.update("bitte");
  await model.save();

  model.open(danke);

  assert.equal(model.error.peek(), null);
  assert.equal(model.original.peek(), "danke");
});
