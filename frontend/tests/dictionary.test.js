import { test } from "node:test";
import assert from "node:assert/strict";
import { mainTranslation, moreLabel, otherTranslations, translationTexts } from "../models/dictionary.js";

const talo = { original: "talo", translations: [{ text: "house" }, { text: "building" }, { text: "home" }] };

test("the first translation is the main one, the rest keep their order", () => {
  assert.deepEqual(translationTexts(talo), ["house", "building", "home"]);
  assert.equal(mainTranslation(talo), "house");
  assert.deepEqual(otherTranslations(talo), ["building", "home"]);
});

test("a word without translations, or no word, has none", () => {
  for (const voci of [{ original: "x", translations: [] }, { original: "x" }, null]) {
    assert.deepEqual(translationTexts(voci), []);
    assert.equal(mainTranslation(voci), "");
    assert.deepEqual(otherTranslations(voci), []);
  }
});

test("moreLabel counts the hidden translations", () => {
  assert.equal(moreLabel(talo, false), "+2 more");
  assert.equal(moreLabel(talo, true), "Show less");
});
