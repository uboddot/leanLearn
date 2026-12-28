import { test } from "node:test";
import assert from "node:assert/strict";
import { State } from "../laf/index.js";
import { createCefrListModel, MAX_BATCH } from "../models/CefrListModel.js";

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

/**
 * the user's words, a stub of VociListModel: it counts the loads, and a load shows `next` if it is set, like a
 * reload after an import
 */
function myWords(vocis = []) {
  const words = {
    vocis: new State(vocis),
    loads: 0,
    next: null,
    load: async () => {
      words.loads++;
      if (words.next) words.vocis.update(words.next);
    },
  };
  return words;
}

const mine = (original, pos) => ({ original, pos });

/** a list of n nouns, sana0 … sana(n-1) */
const nouns = (n) => Array.from({ length: n }, (_, i) => word(`sana${i}`, `word ${i}`));

test("load fetches the levels and shows the first one", async () => {
  const model = createCefrListModel(stub(), myWords());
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
  const model = createCefrListModel(service, myWords());
  await model.load();
  await model.select("A2");
  assert.deepEqual(model.visible(), [kiitos]);
  assert.equal(model.countLabel(), "1 word");
  await model.select("A1");
  assert.deepEqual(model.visible(), [iso, talo]);
  assert.deepEqual(service.calls, ["A1", "A2"]);
});

test("reloading keeps the level shown", async () => {
  const model = createCefrListModel(stub(), myWords());
  await model.load();
  await model.select("A2");
  await model.load();
  assert.equal(model.level.peek(), "A2");
});

test("the filter matches the Finnish word or a translation, ignoring case", async () => {
  const model = createCefrListModel(stub(), myWords());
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
    myWords(),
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
  const noLevels = createCefrListModel(stub({ getLevels: failing }), myWords());
  await noLevels.load();
  assert.equal(noLevels.error.peek(), "offline");
  assert.equal(noLevels.emptyMessage(), null);

  const noWords = createCefrListModel(stub({ getWords: failing }), myWords());
  await noWords.load();
  assert.equal(noWords.error.peek(), "offline");
  assert.equal(noWords.loading.peek(), false);

  const empty = createCefrListModel(stub({ getLevels: async () => [] }), myWords());
  await empty.load();
  assert.equal(empty.level.peek(), null);
  assert.equal(empty.emptyMessage(), "No word lists yet.");
});

test("clear forgets everything, so the next load fetches again", async () => {
  const service = stub();
  const model = createCefrListModel(service, myWords());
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

test("load loads the user's words too, and the words they have are marked", async () => {
  const words = myWords([mine(" ISO ", "adj"), mine("talo", "verb")]);
  const model = createCefrListModel(stub(), words);
  await model.load();
  assert.equal(words.loads, 1);
  assert.equal(model.isOwned(iso), true); // case and whitespace are ignored
  assert.equal(model.isOwned(talo), false); // another part of speech
  assert.equal(model.newCount(), 1);
  assert.equal(model.newLabel(), "1 of 2 not in your words yet");
});

test("a word of the user without a part of speech matches any", async () => {
  const model = createCefrListModel(stub(), myWords([mine("talo", null)]));
  await model.load();
  assert.equal(model.isOwned(talo), true);
  assert.equal(model.isOwned(iso), false);
});

test("the marks follow the user's words", async () => {
  const words = myWords();
  const model = createCefrListModel(stub(), words);
  await model.load();
  assert.equal(model.newCount(), 2);
  words.vocis.update([mine("iso", "adj"), mine("talo", "noun")]);
  assert.equal(model.newCount(), 0);
  assert.equal(model.newLabel(), "All of them are in your words.");
  assert.equal(model.canImport(), false);
});

test("the batch size stays between 1 and the new words, at most the backend's limit", async () => {
  const model = createCefrListModel(stub({ getWords: async () => nouns(300) }), myWords());
  await model.load();
  assert.equal(model.batchSize.peek(), 20);
  model.setBatchSize("0");
  assert.equal(model.batchSize.peek(), 1);
  model.setBatchSize("1000");
  assert.equal(model.batchSize.peek(), MAX_BATCH);
  model.setBatchSize("12.4");
  assert.equal(model.batchSize.peek(), 12);
  model.setBatchSize("");
  assert.equal(model.batchSize.peek(), 20);

  const short = createCefrListModel(stub(), myWords([mine("iso", "adj")]));
  await short.load();
  assert.equal(short.maxBatch(), 1);
  short.setBatchSize("5");
  assert.equal(short.batchSize.peek(), 1);
});

test("importBatch adds the batch, reloads the user's words and says what it did", async () => {
  const imports = [];
  const words = myWords();
  const model = createCefrListModel(
    stub({
      importWords: async (level, count) => {
        imports.push([level, count]);
        return { added: 1, updated: 1 };
      },
    }),
    words,
  );
  await model.load();
  model.setBatchSize("1");
  words.next = [mine("iso", "adj")];
  await model.importBatch();
  assert.deepEqual(imports, [["A1", 1]]);
  assert.equal(words.loads, 2);
  assert.equal(model.importing.peek(), false);
  assert.equal(model.importResult.peek(), "Added 1 word, updated 1 you already had.");
  assert.equal(model.isOwned(iso), true);
  assert.equal(model.newCount(), 1);
});

test("the import result reads well for each outcome and is cleared by another level", async () => {
  let answer;
  const model = createCefrListModel(stub({ importWords: async () => answer }), myWords());
  await model.load();
  answer = { added: 20, updated: 0 };
  await model.importBatch();
  assert.equal(model.importResult.peek(), "Added 20 words.");
  answer = { added: 0, updated: 3 };
  await model.importBatch();
  assert.equal(model.importResult.peek(), "No new words, updated 3 you already had.");
  answer = { added: 0, updated: 0 };
  await model.importBatch();
  assert.equal(model.importResult.peek(), "All words of A1 are already in your words.");
  await model.select("A2");
  assert.equal(model.importResult.peek(), null);
});

test("a second import while one runs is ignored, and nothing is imported when all words are there", async () => {
  let finish;
  let calls = 0;
  const service = stub({
    importWords: () => {
      calls++;
      return new Promise((resolve) => (finish = resolve));
    },
  });
  const model = createCefrListModel(service, myWords());
  await model.load();
  const first = model.importBatch();
  assert.equal(model.importing.peek(), true);
  assert.equal(model.canImport(), false);
  await model.importBatch();
  finish({ added: 2, updated: 0 });
  await first;
  assert.equal(calls, 1);

  const full = createCefrListModel(service, myWords([mine("iso", "adj"), mine("talo", "noun")]));
  await full.load();
  await full.importBatch();
  assert.equal(calls, 1);
});

test("a failed import sets error and keeps the user's words", async () => {
  const words = myWords();
  const model = createCefrListModel(stub({ importWords: failing }), words);
  await model.load();
  await model.importBatch();
  assert.equal(model.error.peek(), "offline");
  assert.equal(model.importResult.peek(), null);
  assert.equal(model.importing.peek(), false);
  assert.equal(words.loads, 1);
});

test("clear resets the import", async () => {
  const model = createCefrListModel(stub({ importWords: async () => ({ added: 1, updated: 0 }) }), myWords());
  await model.load();
  model.setBatchSize("2");
  await model.importBatch();
  model.clear();
  assert.equal(model.batchSize.peek(), 20);
  assert.equal(model.importResult.peek(), null);
  assert.equal(model.showImport(), false);
});

/** the originals of each group's headwords, by group label */
const shape = (groups) => Object.fromEntries(groups.map((g) => [g.label, g.headwords.map((hw) => hw.original)]));

test("the words are grouped A–Z by the Finnish word, Ä and Ö last, whatever the list's order", async () => {
  const words = [word("yllä", "above"), word("öljy", "oil"), word("aamu", "morning"), word("äiti", "mother")];
  const model = createCefrListModel(stub({ getWords: async () => words }), myWords());
  await model.load();
  assert.equal(model.sorts, undefined); // no grouping to choose
  assert.deepEqual(shape(model.groups()), { A: ["aamu"], Y: ["yllä"], Ä: ["äiti"], Ö: ["öljy"] });
  model.query.update("oil");
  assert.deepEqual(shape(model.groups()), { Ö: ["öljy"] });
});

test("words with the same original are numbered senses of one headword", async () => {
  const grammar = { kotusType: 27, verbGroup: null, stem: null, pastParticiple: null, genitive: "kuuden" };
  const six = { ...word("kuusi", "six"), id: "six", pos: "num", ipa: "/ˈkuːsi/", grammar };
  const spruce = { ...word("kuusi", "spruce"), id: "spruce", ipa: "/ˈkuːsi/", grammar };
  const model = createCefrListModel(stub({ getWords: async () => [six, talo, spruce] }), myWords());
  await model.load();
  const [headword] = model.groups()[0].headwords;
  assert.deepEqual(
    headword.senses.map((s) => s.id),
    ["six", "spruce"],
  );
  assert.equal(model.isNumbered(six), true);
  assert.equal(model.senseNumber(spruce), 2);
  assert.equal(model.isNumbered(talo), false);
  assert.equal(model.headwordIpa(headword), "/ˈkuːsi/");
  assert.deepEqual(model.headwordGrammar(headword), []); // the parts of speech differ
  assert.deepEqual(model.senseGrammar(six), ["numeral", "kuuden", "Kotus 27"]);
});

test("a headword is owned when the user has all its senses", async () => {
  const six = { ...word("kuusi", "six"), id: "six", pos: "num" };
  const spruce = { ...word("kuusi", "spruce"), id: "spruce" };
  const words = myWords([mine("kuusi", "num")]);
  const model = createCefrListModel(stub({ getWords: async () => [six, spruce] }), words);
  await model.load();
  const [headword] = model.groups()[0].headwords;
  assert.equal(model.isOwned(six), true);
  assert.equal(model.isOwned(spruce), false);
  assert.equal(model.isHeadwordOwned(headword), false);
  words.vocis.update([mine("kuusi", "num"), mine("kuusi", "noun")]);
  assert.equal(model.isHeadwordOwned(headword), true);
});

test("the other translations of a word are shown on request", async () => {
  const model = createCefrListModel(stub(), myWords());
  await model.load();
  assert.equal(model.firstTranslation(iso).text, "big");
  assert.equal(model.hasMoreTranslations(iso), true);
  assert.equal(model.hasMoreTranslations(talo), false);
  assert.equal(model.moreLabel(iso), "+1 more");
  model.toggleTranslations(iso.id);
  assert.equal(model.isExpanded(iso.id), true);
  assert.equal(model.moreLabel(iso), "Show less");
  assert.deepEqual(
    model.otherTranslations(iso).map((t) => t.text),
    ["large"],
  );
  model.clear();
  assert.equal(model.isExpanded(iso.id), false);
});

test("the A–Z index has the letters of the level shown and starts over with another level", async () => {
  const model = createCefrListModel(stub(), myWords());
  const withWords = () => model.letterIndex.letters().filter((l) => l.hasWords).map((l) => l.letter);
  await model.load();
  assert.equal(model.letterIndex.shown(), true);
  assert.deepEqual(withWords(), ["I", "T"]);

  model.letterIndex.jumpTo("T");
  const loading = model.select("A2");
  assert.equal(model.letterIndex.current.peek(), null);
  assert.equal(model.letterIndex.shown(), false); // while the list loads
  await loading;
  assert.deepEqual(withWords(), ["K"]);

  model.query.update("nothing like this");
  assert.equal(model.letterIndex.shown(), false);
});

test("selecting a level, another or the same again, and clear close the open groups", async () => {
  const model = createCefrListModel(stub(), myWords());
  await model.load();

  for (const close of [() => model.select("A2"), () => model.select("A2"), () => model.load(), () => model.clear()]) {
    model.groupLimit.toggle("T");
    assert.equal(model.groupLimit.isOpen("T"), true);
    await close();
    assert.equal(model.groupLimit.isOpen("T"), false);
  }
});
