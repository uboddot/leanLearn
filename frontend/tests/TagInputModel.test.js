import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_TAGS,
  MAX_TAG_LENGTH,
  createTagInputModel,
  hasAllTags,
  isValidTag,
  normaliseTag,
  tagsOf,
} from "../models/TagInputModel.js";

const known = async () => [
  { name: "food", words: 3, phrases: 1 },
  { name: "football", words: 1, phrases: 0 },
  { name: "holiday", words: 0, phrases: 2 },
  { name: "work", words: 5, phrases: 0 },
];

/** types into the input like a user, one value per input event */
function type(model, text) {
  model.input(text);
}

test("normaliseTag trims, collapses inner whitespace and lowercases in Finnish", () => {
  assert.equal(normaliseTag("  Food "), "food");
  assert.equal(normaliseTag("Street \t  FOOD"), "street food");
  assert.equal(normaliseTag("ÄITI ja　ÖLJY"), "äiti ja öljy");
  assert.equal(normaliseTag("ISTANBUL"), "istanbul");
  assert.equal(normaliseTag(" 　"), "");
});

test("isValidTag allows 1 to 30 characters without a comma, counted as the database does", () => {
  assert.equal(isValidTag("a"), true);
  assert.equal(isValidTag("x".repeat(MAX_TAG_LENGTH)), true);
  assert.equal(isValidTag("😀".repeat(MAX_TAG_LENGTH)), true);
  assert.equal(isValidTag("x".repeat(MAX_TAG_LENGTH + 1)), false);
  assert.equal(isValidTag(""), false);
  assert.equal(isValidTag("a,b"), false);
});

test("tagsOf collects the tags of items sorted in Finnish order, hasAllTags needs every tag", () => {
  const items = [{ tags: ["work", "äiti"] }, { tags: ["food", "work"] }, {}];
  assert.deepEqual(tagsOf(items), ["food", "work", "äiti"]);
  assert.equal(hasAllTags(items[1], ["work", "food"]), true);
  assert.equal(hasAllTags(items[1], ["work", "äiti"]), false);
  assert.equal(hasAllTags(items[2], []), true);
});

test("add on Enter turns the typed text into a normalised tag and empties the input", () => {
  const model = createTagInputModel();
  type(model, "  Street   FOOD ");
  model.add();
  assert.deepEqual(model.tags.peek(), ["street food"]);
  assert.equal(model.draft.peek(), "");
});

test("a comma adds the text before it; several can be pasted at once", () => {
  const model = createTagInputModel();
  type(model, "Work,");
  assert.deepEqual(model.tags.peek(), ["work"]);
  assert.equal(model.draft.peek(), "");

  type(model, "food, Holiday, tra");
  assert.deepEqual(model.tags.peek(), ["work", "food", "holiday"]);
  assert.equal(model.draft.peek(), "tra");
});

test("a tag is not added twice and a blank one is ignored", () => {
  const model = createTagInputModel();
  model.set(["work"]);
  type(model, "WORK");
  model.add();
  type(model, "   ,");
  model.add();
  assert.deepEqual(model.tags.peek(), ["work"]);
  assert.equal(model.draft.peek(), "");
  assert.equal(model.error.peek(), null);
});

test("a tag that is too long stays in the input with an error", () => {
  const model = createTagInputModel();
  const long = "x".repeat(MAX_TAG_LENGTH + 1);
  type(model, `${long},`);
  assert.deepEqual(model.tags.peek(), []);
  assert.equal(model.draft.peek(), long);
  assert.match(model.error.peek(), /at most 30 characters/);

  type(model, "x".repeat(MAX_TAG_LENGTH));
  model.add();
  assert.deepEqual(model.tags.peek(), ["x".repeat(MAX_TAG_LENGTH)]);
  assert.equal(model.error.peek(), null);
});

test("an item has at most 10 tags", () => {
  const model = createTagInputModel();
  model.set(Array.from({ length: MAX_TAGS - 1 }, (_, i) => `t${i}`));
  assert.equal(model.isFull(), false);

  type(model, "last, one too many");
  assert.equal(model.tags.peek().length, MAX_TAGS);
  assert.equal(model.isFull(), true);
  assert.equal(model.draft.peek(), "one too many"); // still being typed

  model.add();
  assert.equal(model.tags.peek().length, MAX_TAGS);
  assert.equal(model.draft.peek(), "one too many");
  assert.match(model.error.peek(), /At most 10 tags/);
  assert.deepEqual(model.value(), model.tags.peek()); // what is typed beyond the limit is not saved
});

test("remove and removeLast drop tags; set replaces them and clears the input", () => {
  const model = createTagInputModel();
  model.set(["food", "work", "holiday"]);
  model.remove("work");
  assert.deepEqual(model.tags.peek(), ["food", "holiday"]);
  model.removeLast();
  assert.deepEqual(model.tags.peek(), ["food"]);

  type(model, "draft");
  model.set(["other"]);
  assert.deepEqual(model.tags.peek(), ["other"]);
  assert.equal(model.draft.peek(), "");

  model.set([]);
  model.removeLast();
  assert.deepEqual(model.tags.peek(), []);
});

test("suggestions are the known tags starting with the typed text, not chosen yet", async () => {
  const model = createTagInputModel(known);
  await model.loadKnown();
  assert.deepEqual(model.suggestions(), []); // nothing typed

  type(model, "Fo");
  assert.deepEqual(model.suggestions(), ["food", "football"]);

  model.set(["food"]);
  type(model, "fo");
  assert.deepEqual(model.suggestions(), ["football"]);

  type(model, "football"); // typed in full, nothing left to suggest
  assert.deepEqual(model.suggestions(), []);
});

test("the arrow keys highlight a suggestion, which add then takes", async () => {
  const model = createTagInputModel(known);
  await model.loadKnown();
  type(model, "fo");

  model.moveActive(1);
  model.moveActive(1);
  assert.equal(model.isActive(1), true);
  model.moveActive(1); // past the end, nothing is highlighted
  assert.equal(model.active.peek(), -1);
  model.moveActive(-1); // up from nothing goes to the last
  assert.equal(model.isActive(1), true);

  model.add();
  assert.deepEqual(model.tags.peek(), ["football"]);
  assert.equal(model.draft.peek(), "");
  assert.equal(model.active.peek(), -1);
});

test("pick adds a suggestion and empties the input", async () => {
  const model = createTagInputModel(known);
  await model.loadKnown();
  type(model, "ho");
  model.pick("holiday");
  assert.deepEqual(model.tags.peek(), ["holiday"]);
  assert.equal(model.draft.peek(), "");
});

test("loadKnownOnce loads only the first time; a failure leaves no suggestions", async () => {
  let calls = 0;
  const model = createTagInputModel(async () => {
    calls++;
    return [{ name: "work" }];
  });
  model.loadKnownOnce();
  await Promise.resolve();
  await Promise.resolve();
  model.loadKnownOnce();
  assert.equal(calls, 1);
  assert.deepEqual(model.known.peek(), ["work"]);

  const failing = createTagInputModel(async () => {
    throw new Error("offline");
  });
  await failing.loadKnown();
  assert.deepEqual(failing.known.peek(), []);

  const without = createTagInputModel();
  await without.loadKnown();
  assert.deepEqual(without.known.peek(), []);
});

test("value is the chosen tags and a valid typed one, without repeats", () => {
  const model = createTagInputModel();
  model.set(["work"]);
  type(model, " Food ");
  assert.deepEqual(model.value(), ["work", "food"]);

  type(model, "WORK");
  assert.deepEqual(model.value(), ["work"]);

  type(model, "x".repeat(MAX_TAG_LENGTH + 1));
  assert.deepEqual(model.value(), ["work"]);
});
