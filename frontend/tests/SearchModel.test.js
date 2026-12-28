import { test } from "node:test";
import assert from "node:assert/strict";
import { createSearchModel, vociOf } from "../models/SearchModel.js";

const taloon = {
  word: "taloon",
  lemma: "talo",
  pos: "noun",
  forms: ["illative singular"],
  ipa: "/ˈtɑlo/",
  grammar: { kotusType: 1, verbGroup: null, genitive: "talon", partitive: "taloa", pluralPartitive: "taloja" },
  glosses: [
    { text: "house", note: "building meant to serve as a human abode", labels: [] },
    { text: "building", note: null, labels: ["informal"] },
  ],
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

const sense = (text, note = null, labels = []) => ({ text, note, labels });

test("vociOf takes the lemma, pos, IPA, grammar and all meanings with notes and labels, without repeats", () => {
  assert.deepEqual(
    vociOf({
      lemma: "kuusi",
      pos: "noun",
      ipa: "/ˈkuːsi/",
      grammar: { kotusType: 24 },
      glosses: [
        sense("spruce", "tree of genus Picea"),
        sense("spruce", "wood"),
        sense("Christmas tree", null, ["informal"]),
        sense("  "),
      ],
    }),
    {
      original: "kuusi",
      pos: "noun",
      ipa: "/ˈkuːsi/",
      grammar: { kotusType: 24 },
      translations: [
        { text: "spruce", note: "tree of genus Picea", labels: [] },
        { text: "Christmas tree", note: null, labels: ["informal"] },
      ],
    },
  );
  const bare = vociOf({ lemma: "x", pos: "", glosses: [{ text: "y" }] });
  assert.equal(bare.pos, null);
  assert.equal(bare.ipa, null);
  assert.equal(bare.grammar, null);
  assert.deepEqual(bare.translations, [{ text: "y", note: null, labels: [] }]);
  assert.equal(
    vociOf({ lemma: "x", pos: "n", glosses: Array.from({ length: 25 }, (_, i) => sense(`m${i}`)) }).translations
      .length,
    20,
  );
});

test("add saves the whole entry with all its meanings once", async () => {
  const words = vocabulary();
  const model = createSearchModel({}, words);

  await model.add(taloon);
  await model.add(taloon);

  assert.deepEqual(words.words, [
    {
      original: "talo",
      pos: "noun",
      ipa: "/ˈtɑlo/",
      grammar: taloon.grammar,
      translations: [
        { text: "house", note: "building meant to serve as a human abode", labels: [] },
        { text: "building", note: null, labels: ["informal"] },
      ],
    },
  ]);
  assert.equal(model.isAdded(taloon), true);
  assert.equal(model.adding.peek(), false);
});

test("a result shows its grammar after the part of speech, and its senses as they will be saved", () => {
  const model = createSearchModel({}, vocabulary());
  assert.equal(model.posOf(taloon), "noun");
  assert.equal(model.posOf({ ...taloon, pos: "adj" }), "adjective");
  assert.deepEqual(model.grammarOf(taloon), ["talon, taloa, taloja", "Kotus 1"]);
  assert.deepEqual(model.grammarOf({ ...taloon, grammar: null }), []);
  assert.deepEqual(model.sensesOf(taloon), [
    { text: "house", note: "building meant to serve as a human abode", labels: "" },
    { text: "building", note: null, labels: "informal" },
  ]);
});

test("the noun and the numeral of a word are added separately", async () => {
  const words = vocabulary();
  const model = createSearchModel({}, words);
  const noun = { word: "kuusi", lemma: "kuusi", pos: "noun", forms: [], glosses: [sense("spruce")] };
  const numeral = { ...noun, pos: "num", glosses: [sense("six")] };

  await model.add(noun);
  assert.equal(model.isAdded(noun), true);
  assert.equal(model.isAdded(numeral), false);

  await model.add(numeral);
  assert.deepEqual(
    words.words.map((w) => [w.pos, w.translations]),
    [
      ["noun", [{ text: "spruce", note: null, labels: [] }]],
      ["num", [{ text: "six", note: null, labels: [] }]],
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
  assert.equal(model.addLabel({ ...taloon, pos: "num" }), "Add as numeral");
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

const house = [
  { pos: "noun", sense: "human abode", words: ["talo"] },
  { pos: "noun", sense: "home for animal", words: ["koppi", "navetta"] },
];

test("English search asks for the Finnish translations of the trimmed word", async () => {
  let asked;
  const model = createSearchModel(
    {
      lookup: async () => assert.fail("no Finnish lookup"),
      translations: async (...args) => {
        asked = args;
        return house;
      },
    },
    vocabulary(),
  );
  model.setDirection("en");
  model.query.update("  house ");

  await model.search();

  assert.deepEqual(asked, ["en", "fi", "house"]);
  assert.equal(model.term.peek(), "house");
  assert.equal(model.open.peek(), true);
  assert.deepEqual(model.translationGroups.peek(), house);
  assert.deepEqual(model.results.peek(), []);
  assert.equal(model.noResults(), false);
});

test("Finnish search is the default and does not ask for translations", async () => {
  let looked = false;
  const model = createSearchModel(
    {
      lookup: async () => {
        looked = true;
        return [taloon];
      },
      translations: async () => assert.fail("no translations"),
    },
    vocabulary(),
  );
  model.query.update("taloon");

  await model.search();

  assert.equal(model.direction.peek(), "fi");
  assert.equal(looked, true);
});

test("searching in the other direction clears the other results", async () => {
  const model = createSearchModel(
    { lookup: async () => [taloon], translations: async () => house },
    vocabulary(),
  );
  model.query.update("taloon");
  await model.search();

  model.setDirection("en");
  model.query.update("house");
  await model.search();
  assert.deepEqual(model.results.peek(), []);
  assert.deepEqual(model.translationGroups.peek(), house);

  model.setDirection("fi");
  model.query.update("taloon");
  await model.search();
  assert.deepEqual(model.translationGroups.peek(), []);
  assert.deepEqual(model.results.peek(), [taloon]);
});

test("an older English search does not overwrite a newer one", async () => {
  const pending = {};
  const model = createSearchModel(
    { translations: (source, target, word) => new Promise((resolve) => (pending[word] = resolve)) },
    vocabulary(),
  );
  model.setDirection("en");
  model.query.update("home");
  const first = model.search();
  model.query.update("house");
  const second = model.search();

  pending.house(house);
  await second;
  pending.home([{ pos: "noun", sense: "dwelling", words: ["koti"] }]);
  await first;

  assert.equal(model.term.peek(), "house");
  assert.deepEqual(model.translationGroups.peek(), house);
});

test("English search sets error when the service fails", async () => {
  const model = createSearchModel({ translations: failing }, vocabulary());
  model.setDirection("en");
  model.query.update("house");

  await model.search();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.loading.peek(), false);
  assert.equal(model.noResults(), false);
});

test("an English word without Finnish translations says so", async () => {
  const model = createSearchModel({ translations: async () => [] }, vocabulary());
  model.setDirection("en");
  model.query.update("asdfgh");

  await model.search();

  assert.equal(model.noResults(), true);
  assert.equal(model.emptyMessage(), "No Finnish translations found for “asdfgh”.");
});

test("the empty message belongs to the search, not to a later toggle", async () => {
  const model = createSearchModel({ lookup: async () => [] }, vocabulary());
  model.query.update("xyzzy");
  await model.search();

  model.setDirection("en");

  assert.equal(model.emptyMessage(), "No results.");
});

test("lookUp switches to Finnish and looks the word up", async () => {
  let asked;
  const model = createSearchModel(
    {
      lookup: async (...args) => {
        asked = args;
        return [taloon];
      },
      translations: async () => house,
    },
    vocabulary(),
  );
  model.setDirection("en");
  model.query.update("house");
  await model.search();

  await model.lookUp("talo");

  assert.deepEqual(asked, ["fi", "talo"]);
  assert.equal(model.direction.peek(), "fi");
  assert.equal(model.query.peek(), "talo");
  assert.equal(model.term.peek(), "talo");
  assert.deepEqual(model.translationGroups.peek(), []);
  assert.deepEqual(model.results.peek(), [taloon]);
});

test("the search bar's label and placeholder follow the direction", () => {
  const model = createSearchModel({}, vocabulary());
  assert.equal(model.label(), "Look up a Finnish word");
  assert.equal(model.placeholder(), "Look up a Finnish word, e.g. taloon");
  assert.equal(model.placeholder(true), "e.g. kirja, juosta, talo…");

  model.setDirection("en");
  assert.equal(model.label(), "Look up an English word");
  assert.equal(model.placeholder(), "Look up an English word, e.g. house");

  model.setDirection("sv"); // not a direction
  assert.equal(model.direction.peek(), "en");
});

test("clear resets the translations", async () => {
  const model = createSearchModel({ translations: async () => house }, vocabulary());
  model.setDirection("en");
  model.query.update("house");
  await model.search();

  model.clear();

  assert.deepEqual(model.translationGroups.peek(), []);
  assert.equal(model.open.peek(), false);
});
