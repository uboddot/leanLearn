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

test("the verb groups page has its own page and selects a group", () => {
  const nav = createNavModel("#/grammar/verbs/3");
  assert.equal(nav.page.peek(), "grammar");
  assert.equal(nav.group(), 3);
  nav.sync("#/grammar/verbs");
  assert.equal(nav.page.peek(), "grammar");
  assert.equal(nav.group(), 1);
  nav.sync("#/grammar/verbs/6");
  assert.equal(nav.group(), 6);
});

test("invalid verb groups fall back to the first group", () => {
  for (const group of ["0", "7", "2.5", "abc", ""]) {
    const nav = createNavModel(`#/grammar/verbs/${group}`);
    assert.equal(nav.page.peek(), "grammar", group);
    assert.equal(nav.group(), 1, group);
  }
});

test("other grammar hashes and other pages behave as before", () => {
  assert.equal(createNavModel("#/grammar").page.peek(), "home");
  assert.equal(createNavModel("#/grammar/nouns").page.peek(), "home");
  assert.equal(createNavModel("#/grammar/verbs/3/x").page.peek(), "home");
  const nav = createNavModel("#/grammar/verbs/4");
  nav.sync("#/words");
  assert.equal(nav.page.peek(), "words");
  assert.equal(nav.group(), 1);
});
