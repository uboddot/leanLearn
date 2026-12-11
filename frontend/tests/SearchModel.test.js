import { test } from "node:test";
import assert from "node:assert/strict";
import { createSearchModel, translationOf, vociOf } from "../models/SearchModel.js";

const taloon = {
  word: "taloon",
  lemma: "talo",
  pos: "noun",
  forms: ["illative singular"],
  glosses: ["house (building meant to serve as a human abode)", "building"],
};

/** in-memory stand-in for the word list model */
function vocabulary() {
  const words = [];
  return {
    words,
    addWord: async (voci) => {
      words.push(voci);
      return { id: String(words.length), ...voci };
    },
    contains: (original, pos) => words.some((w) => w.original === original && w.pos === pos),
  };
}

const failing = async () => {
  throw new Error("offline");
};

test("translationOf drops usage notes and a trailing explanation", () => {
  assert.equal(translationOf("house (building meant to serve as a human abode)"), "house");
  assert.equal(
    translationOf("to go [with illative of third infinitive ‘to do’] (move away from a point of reference)"),
    "to go",
  );
  assert.equal(
    translationOf("to go, enter, start [(of direction or state) with illative] (general verb)"),
    "to go, enter, start",
  );
  assert.equal(translationOf("Norway spruce, Picea abies"), "Norway spruce, Picea abies");
  assert.equal(translationOf("(only brackets)"), "(only brackets)");
  assert.equal(translationOf("x".repeat(300)).length, 255);
});

test("search looks up the trimmed Finnish word and opens the result page", async () => {
  let asked;
  const model = createSearchModel(
    {
      lookup: async (lang, word) => {
        asked = [lang, word];
        return [taloon];
      },
    },
    vocabulary(),
  );
  model.query.update("  taloon ");

  await model.search();

  assert.deepEqual(asked, ["fi", "taloon"]);
  assert.equal(model.open.peek(), true);
  assert.equal(model.term.peek(), "taloon");
  assert.deepEqual(model.results.peek(), [taloon]);
  assert.equal(model.loading.peek(), false);
  assert.equal(model.noResults(), false);
});

test("search does nothing for a blank query", async () => {
  let called = false;
  const model = createSearchModel({ lookup: async () => (called = true) }, vocabulary());
  model.query.update("   ");

  assert.equal(model.canSearch(), false);
  await model.search();

  assert.equal(called, false);
  assert.equal(model.open.peek(), false);
});

test("unknown word shows no results", async () => {
  const model = createSearchModel({ lookup: async () => [] }, vocabulary());
  model.query.update("xyzzy");

  await model.search();

  assert.equal(model.noResults(), true);
});

test("search sets error when the service fails", async () => {
  const model = createSearchModel({ lookup: failing }, vocabulary());
  model.query.update("talo");

  await model.search();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.loading.peek(), false);
  assert.equal(model.noResults(), false);
});

test("an older search does not overwrite a newer one", async () => {
  const pending = {};
  const model = createSearchModel(
    { lookup: (lang, word) => new Promise((resolve) => (pending[word] = resolve)) },
    vocabulary(),
  );
  model.query.update("talo");
  const first = model.search();
  model.query.update("taloon");
  const second = model.search();

  pending.taloon([taloon]);
  await second;
  pending.talo([{ ...taloon, word: "talo", forms: [] }]);
  await first;

  assert.equal(model.term.peek(), "taloon");
  assert.deepEqual(model.results.peek(), [taloon]);
});

test("formOf describes inflected words only", () => {
  const model = createSearchModel({}, vocabulary());
  assert.equal(model.formOf(taloon), "illative singular of talo");
  assert.equal(
    model.formOf({ ...taloon, forms: ["nominative plural", "accusative plural"] }),
    "nominative plural / accusative plural of talo",
  );
  assert.equal(model.formOf({ ...taloon, word: "talo", forms: [] }), null);
});

test("sourceUrl links the lemma's Finnish Wiktionary entry", () => {
  const model = createSearchModel({}, vocabulary());
  assert.equal(
    model.sourceUrl({ ...taloon, lemma: "mennä" }),
    "https://en.wiktionary.org/wiki/menn%C3%A4#Finnish",
  );
});

test("inflection keeps one forms model per lemma and part of speech until the next search", async () => {
  const model = createSearchModel({ lookup: async () => [taloon] }, vocabulary());
  const first = model.inflection(taloon);

  assert.equal(model.inflection({ ...taloon, glosses: [] }), first);
  assert.notEqual(model.inflection({ ...taloon, pos: "verb" }), first);

  model.query.update("taloon");
  await model.search();
  assert.notEqual(model.inflection(taloon), first);
});

test("vociOf takes the lemma, the part of speech and all meanings, shortened and without repeats", () => {
  assert.deepEqual(
    vociOf({
      lemma: "kuusi",
      pos: "noun",
      glosses: ["spruce (tree of genus Picea)", "spruce [wood]", "Christmas tree", "  "],
    }),
    {
      original: "kuusi",
      pos: "noun",
      translations: [{ text: "spruce" }, { text: "Christmas tree" }],
    },
  );
  assert.equal(vociOf({ lemma: "x", pos: "", glosses: ["y"] }).pos, null);
  assert.equal(
    vociOf({ lemma: "x", pos: "n", glosses: Array.from({ length: 25 }, (_, i) => `m${i}`) }).translations.length,
    20,
  );
});

test("add saves the whole entry with all its meanings once", async () => {
  const words = vocabulary();
  const model = createSearchModel({}, words);

  await model.add(taloon);
  await model.add(taloon);

  assert.deepEqual(words.words, [
    { original: "talo", pos: "noun", translations: [{ text: "house" }, { text: "building" }] },
  ]);
  assert.equal(model.isAdded(taloon), true);
  assert.equal(model.adding.peek(), false);
});

test("the noun and the numeral of a word are added separately", async () => {
  const words = vocabulary();
  const model = createSearchModel({}, words);
  const noun = { word: "kuusi", lemma: "kuusi", pos: "noun", forms: [], glosses: ["spruce"] };
  const numeral = { ...noun, pos: "num", glosses: ["six"] };

  await model.add(noun);
  assert.equal(model.isAdded(noun), true);
  assert.equal(model.isAdded(numeral), false);

  await model.add(numeral);
  assert.deepEqual(
    words.words.map((w) => [w.pos, w.translations]),
    [
      ["noun", [{ text: "spruce" }]],
      ["num", [{ text: "six" }]],
    ],
  );
});

test("add skips an entry without meanings", async () => {
  const words = vocabulary();
  const model = createSearchModel({}, words);

  await model.add({ ...taloon, glosses: [] });

  assert.deepEqual(words.words, []);
});

test("addLabel names the part of speech", () => {
  const model = createSearchModel({}, vocabulary());
  assert.equal(model.addLabel(taloon), "Add as noun");
  assert.equal(model.addLabel({ ...taloon, pos: "" }), "Add");
});

test("add sets error when saving fails", async () => {
  const model = createSearchModel({}, { addWord: failing, contains: () => false });

  await model.add(taloon);

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.adding.peek(), false);
});

test("clear resets the search and ignores a running lookup", async () => {
  let resolve;
  const model = createSearchModel(
    { lookup: () => new Promise((r) => (resolve = r)) },
    vocabulary(),
  );
  model.query.update("taloon");
  const running = model.search();

  model.clear();
  resolve([taloon]);
  await running;

  assert.equal(model.query.peek(), "");
  assert.equal(model.open.peek(), false);
  assert.deepEqual(model.results.peek(), []);
  assert.equal(model.loading.peek(), false);
});
