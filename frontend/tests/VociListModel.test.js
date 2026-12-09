import { test } from "node:test";
import assert from "node:assert/strict";
import { createVociListModel } from "../models/VociListModel.js";

const words = [{ id: "1", original: "danke", translation: "kiitos" }];

test("load fills vocis", async () => {
  const model = createVociListModel({ getVocis: async () => words });
  await model.load();
  assert.deepEqual(model.vocis.peek(), words);
  assert.equal(model.error.peek(), null);
});

test("load sets error when the service fails", async () => {
  const model = createVociListModel({
    getVocis: async () => {
      throw new Error("offline");
    },
  });
  await model.load();
  assert.deepEqual(model.vocis.peek(), []);
  assert.equal(model.error.peek(), "offline");
});
