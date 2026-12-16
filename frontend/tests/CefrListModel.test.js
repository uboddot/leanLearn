import { test } from "node:test";
import assert from "node:assert/strict";
import { createCefrListModel, grammarOf, translationsText } from "../models/CefrListModel.js";

const word = (original, ...texts) => ({
  id: original,
  original,
  pos: "noun",
  translations: texts.map((text) => ({ text, note: null, labels: [] })),
});
const iso = { ...word("iso", "big", "large"), pos: "adj" };
const talo = word("talo", "house");
const kiitos = { ...word("kiitos", "please", "thanks"), pos: "intj" };
const LEVELS = [
  { level: "A1", count: 2 },
  { level: "A2", count: 1 },
];
const LISTS = { A1: [iso, talo], A2: [kiitos] };

/** a service stub that counts the list requests */
function stub(overrides = {}) {
  const calls = [];
  return {
    calls,
    getLevels: async () => LEVELS,
    getWords: async (level) => {
      calls.push(level);
      return LISTS[level] ?? [];
    },
    ...overrides,
  };
}

const failing = async () => {
  throw new Error("offline");
};

test("load fetches the levels and shows the first one", async () => {
  const model = createCefrListModel(stub());
  await model.load();
  assert.deepEqual(model.levels.peek(), LEVELS);
  assert.equal(model.level.peek(), "A1");
  assert.equal(model.isSelected("A1"), true);
  assert.deepEqual(model.visible(), [iso, talo]);
  assert.equal(model.countLabel(), "2 words");
  assert.equal(model.emptyMessage(), null);
  assert.equal(model.loading.peek(), false);
});

test("select shows another level and loads each list only once", async () => {
  const service = stub();
  const model = createCefrListModel(service);
  await model.load();
  await model.select("A2");
  assert.deepEqual(model.visible(), [kiitos]);
  assert.equal(model.countLabel(), "1 word");
  await model.select("A1");
  assert.deepEqual(model.visible(), [iso, talo]);
  assert.deepEqual(service.calls, ["A1", "A2"]);
});

test("reloading keeps the level shown", async () => {
  const model = createCefrListModel(stub());
  await model.load();
  await model.select("A2");
  await model.load();
  assert.equal(model.level.peek(), "A2");
});

test("the filter matches the Finnish word or a translation, ignoring case", async () => {
  const model = createCefrListModel(stub());
  await model.load();
  model.query.update(" LARGE ");
  assert.deepEqual(model.visible(), [iso]);
  assert.equal(model.countLabel(), "1 of 2 words");
  model.query.update("tal");
  assert.deepEqual(model.visible(), [talo]);
  model.query.update("xyz");
  assert.deepEqual(model.visible(), []);
  assert.equal(model.emptyMessage(), "No word matches “xyz”.");
});

test("a slower answer for an earlier level does not replace the level chosen since", async () => {
  let resolveA2;
  const model = createCefrListModel(
    stub({
      getWords: (level) =>
        level === "A2" ? new Promise((resolve) => (resolveA2 = resolve)) : Promise.resolve(LISTS[level]),
    }),
  );
  await model.load();
  const slow = model.select("A2");
  assert.equal(model.loading.peek(), true);
  await model.select("A1");
  assert.equal(model.loading.peek(), false);
  resolveA2([kiitos]);
  await slow;
  assert.equal(model.level.peek(), "A1");
  assert.deepEqual(model.visible(), [iso, talo]);
  assert.equal(model.loading.peek(), false);
});

test("failures set error; without levels the page says so", async () => {
  const noLevels = createCefrListModel(stub({ getLevels: failing }));
  await noLevels.load();
  assert.equal(noLevels.error.peek(), "offline");
  assert.equal(noLevels.emptyMessage(), null);

  const noWords = createCefrListModel(stub({ getWords: failing }));
  await noWords.load();
  assert.equal(noWords.error.peek(), "offline");
  assert.equal(noWords.loading.peek(), false);

  const empty = createCefrListModel(stub({ getLevels: async () => [] }));
  await empty.load();
  assert.equal(empty.level.peek(), null);
  assert.equal(empty.emptyMessage(), "No word lists yet.");
});

test("clear forgets everything, so the next load fetches again", async () => {
  const service = stub();
  const model = createCefrListModel(service);
  await model.load();
  model.query.update("iso");
  model.clear();
  assert.deepEqual(model.levels.peek(), []);
  assert.equal(model.level.peek(), null);
  assert.deepEqual(model.visible(), []);
  assert.equal(model.query.peek(), "");
  await model.load();
  assert.deepEqual(service.calls, ["A1", "A1"]);
});

test("translationsText joins the translations", () => {
  assert.equal(translationsText(iso), "big, large");
});

test("grammarOf shows the part of speech and the grammar like a saved word", () => {
  const grammar = {
    kotusType: 1,
    verbGroup: null,
    stem: null,
    pastParticiple: null,
    genitive: "talon",
    partitive: "taloa",
    pluralPartitive: "taloja",
  };
  assert.deepEqual(grammarOf({ ...talo, grammar }), ["noun", "talon, taloa, taloja", "Kotus 1"]);
  assert.deepEqual(grammarOf({ ...iso, grammar: null }), ["adjective"]);
});
