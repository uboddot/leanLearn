import { test } from "node:test";
import assert from "node:assert/strict";
import { createExampleDraft } from "../models/ExampleDraftModel.js";

const paistaa = { id: "5", original: "paistaa", translations: [{ text: "to shine" }, { text: "to glow" }] };

function draft({ addExample = async (id, sentence) => ({ id, examples: [sentence] }), suggest, available } = {}) {
  const saved = [];
  const ai = suggest && { available: available ?? (() => true), suggestExample: suggest };
  return { saved, model: createExampleDraft(paistaa, { addExample, onSaved: (v) => saved.push(v), ai }) };
}

test("a draft is for the main meaning of its word and saves the trimmed sentence", async () => {
  const { model, saved } = draft();
  assert.equal(model.meaning, "to shine");
  assert.equal(model.existing, null);
  assert.equal(model.canSave(), false);

  model.sentence.update(" Aurinko paistaa. ");
  assert.equal(await model.save(), true);

  assert.deepEqual(saved, [{ id: "5", examples: ["Aurinko paistaa."] }]);
  assert.equal(model.busy.peek(), false);
});

test("a failed save keeps the sentence and tells why", async () => {
  const { model, saved } = draft({
    addExample: async () => {
      throw new Error("offline");
    },
  });
  model.sentence.update("Aurinko paistaa.");

  assert.equal(await model.save(), false);
  assert.equal(model.error.peek(), "offline");
  assert.equal(model.sentence.peek(), "Aurinko paistaa.");
  assert.deepEqual(saved, []);
});

test("suggest puts the AI's sentence into the input and keeps its translation to check", async () => {
  const calls = [];
  const { model } = draft({
    suggest: async (lang, id) => {
      calls.push([lang, id]);
      return { sentence: "Aurinko paistaa.", translation: "The sun is shining." };
    },
  });
  assert.equal(model.showsSuggest(), true);

  await model.suggest();

  assert.deepEqual(calls, [["fi", "5"]]);
  assert.equal(model.sentence.peek(), "Aurinko paistaa.");
  assert.deepEqual(model.suggestion.peek(), { sentence: "Aurinko paistaa.", translation: "The sun is shining." });
  assert.equal(model.suggesting.peek(), false);
});

test("without AI features there is no suggestion, and a failed one explains itself", async () => {
  assert.equal(draft().model.showsSuggest(), false);
  const off = draft({ suggest: async () => ({}), available: () => false }).model;
  assert.equal(off.canSuggest(), false);

  const { model } = draft({
    suggest: async () => {
      throw Object.assign(new Error("Request failed: 503"), { status: 503 });
    },
  });
  await model.suggest();
  assert.equal(model.error.peek(), "AI features are switched off on this server.");
  assert.equal(model.sentence.peek(), "");
});
