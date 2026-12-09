import { test } from "node:test";
import assert from "node:assert/strict";
import { createNavModel } from "../models/NavModel.js";

test("starts on the words page without a hash", () => {
  assert.equal(createNavModel("").page.peek(), "words");
});

test("starts on the page in the hash", () => {
  assert.equal(createNavModel("#/practice").page.peek(), "practice");
});

test("sync follows the hash and falls back to words for unknown pages", () => {
  const nav = createNavModel();
  nav.sync("#/practice");
  assert.equal(nav.page.peek(), "practice");
  assert.equal(nav.isActive("practice"), true);
  nav.sync("#/nope");
  assert.equal(nav.page.peek(), "words");
});
