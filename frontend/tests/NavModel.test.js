import { test } from "node:test";
import assert from "node:assert/strict";
import { createNavModel } from "../models/NavModel.js";

test("starts on the home page without a hash", () => {
  assert.equal(createNavModel("").page.peek(), "home");
});

test("starts on the page in the hash", () => {
  assert.equal(createNavModel("#/practice").page.peek(), "practice");
  assert.equal(createNavModel("#/words").page.peek(), "words");
});

test("sync follows the hash and falls back to home for unknown pages", () => {
  const nav = createNavModel();
  nav.sync("#/practice");
  assert.equal(nav.page.peek(), "practice");
  assert.equal(nav.isActive("practice"), true);
  nav.sync("#/nope");
  assert.equal(nav.page.peek(), "home");
  assert.equal(nav.isActive("home"), true);
});
