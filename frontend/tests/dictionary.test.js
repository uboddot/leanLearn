import { test } from "node:test";
import assert from "node:assert/strict";
import {
  firstTranslation,
  grammarLine,
  mainTranslation,
  moreLabel,
  otherTranslations,
  POS_CODES,
  posLabel,
  shown,
  translationTexts,
} from "../models/dictionary.js";

const talo = { original: "talo", translations: [{ text: "house" }, { text: "building" }, { text: "home" }] };
const plain = (text) => ({ text, note: null, labels: "" });

test("the first translation is the main one, the rest keep their order", () => {
  assert.deepEqual(translationTexts(talo), ["house", "building", "home"]);
  assert.equal(mainTranslation(talo), "house");
  assert.deepEqual(firstTranslation(talo), plain("house"));
  assert.deepEqual(otherTranslations(talo), [plain("building"), plain("home")]);
});

test("a word without translations, or no word, has none", () => {
  for (const voci of [{ original: "x", translations: [] }, { original: "x" }, null]) {
    assert.deepEqual(translationTexts(voci), []);
    assert.equal(mainTranslation(voci), "");
    assert.equal(firstTranslation(voci), null);
    assert.deepEqual(otherTranslations(voci), []);
  }
});

test("a shown translation has its labels joined and an empty note as none", () => {
  assert.deepEqual(shown({ text: "to come", note: "move nearer", labels: ["impersonal", "intransitive"] }), {
    text: "to come",
    note: "move nearer",
    labels: "impersonal, intransitive",
  });
  assert.deepEqual(shown({ text: "six", note: "", labels: [] }), plain("six"));
});

test("moreLabel counts the hidden translations", () => {
  assert.equal(moreLabel(talo, false), "+2 more");
  assert.equal(moreLabel(talo, true), "Show less");
});

test("grammarLine of a noun: part of speech, key cases, Kotus type", () => {
  const noun = {
    pos: "noun",
    grammar: { kotusType: 1, verbGroup: null, genitive: "talon", partitive: "taloa", pluralPartitive: "taloja" },
  };
  assert.deepEqual(grammarLine(noun), ["noun", "talon, taloa, taloja", "Kotus 1"]);
  assert.deepEqual(grammarLine(noun, { withPos: false }), ["talon, taloa, taloja", "Kotus 1"]);
});

test("grammarLine of a verb: part of speech, type, stem, past participle, Kotus type", () => {
  const verb = { pos: "verb", grammar: { kotusType: 67, verbGroup: 3, stem: "tule", pastParticiple: "tullut" } };
  assert.deepEqual(grammarLine(verb), ["verb", "type 3", "stem tule-", "pp. tullut", "Kotus 67"]);
});

test("grammarLine leaves out what is unknown", () => {
  assert.deepEqual(grammarLine({ pos: "adj", grammar: null }), ["adjective"]);
  assert.deepEqual(grammarLine({ pos: "noun", grammar: { partitive: "vettä" } }), ["noun", "vettä"]);
  assert.deepEqual(grammarLine({ pos: null }), []);
  assert.deepEqual(grammarLine(null), []);
});

test("posLabel spells out the short codes and keeps the others", () => {
  assert.equal(posLabel("adj"), "adjective");
  assert.equal(posLabel("num"), "numeral");
  assert.equal(posLabel("noun"), "noun");
  assert.equal(posLabel("suffix"), "suffix");
  assert.equal(new Set(POS_CODES).size, POS_CODES.length);
});
