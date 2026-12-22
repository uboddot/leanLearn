import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createVociListModel,
  groupByAdded,
  groupByLetter,
  groupByLevel,
  search,
  withHeadwords,
} from "../models/VociListModel.js";

const words = [{ id: "1", original: "danke", translations: [{ text: "kiitos" }] }];

const failing = async () => {
  throw new Error("offline");
};

test("load fills vocis", async () => {
  const model = createVociListModel({ getVocis: async () => words });
  await model.load();
  assert.deepEqual(model.vocis.peek(), words);
  assert.equal(model.error.peek(), null);
});

test("clear empties vocis and error and resets search and sort", async () => {
  const model = createVociListModel({ getVocis: async () => words });
  await model.load();
  model.error.update("old error");
  model.query.update("dan");
  model.selectSort("level");
  model.clear();
  assert.deepEqual(model.vocis.peek(), []);
  assert.equal(model.error.peek(), null);
  assert.equal(model.query.peek(), "");
  assert.equal(model.sort.peek(), "letter");
});

test("load sets error when the service fails", async () => {
  const model = createVociListModel({ getVocis: failing });
  await model.load();
  assert.deepEqual(model.vocis.peek(), []);
  assert.equal(model.error.peek(), "offline");
});

test("remove drops the entry", async () => {
  let deleted;
  const model = createVociListModel({
    getVocis: async () => words,
    deleteVoci: async (id) => {
      deleted = id;
    },
  });
  await model.load();

  await model.remove("1");

  assert.equal(deleted, "1");
  assert.deepEqual(model.vocis.peek(), []);
});

test("remove sets error on failure and keeps the entry", async () => {
  const model = createVociListModel({ getVocis: async () => words, deleteVoci: failing });
  await model.load();

  await model.remove("1");

  assert.equal(model.error.peek(), "offline");
  assert.deepEqual(model.vocis.peek(), words);
});

test("addWord appends the created word", async () => {
  const model = createVociListModel({ createVoci: async (voci) => ({ id: "2", ...voci }) });

  const created = await model.addWord({ original: "talo", translations: [{ text: "house" }] });

  assert.deepEqual(created, { id: "2", original: "talo", translations: [{ text: "house" }] });
  assert.deepEqual(model.vocis.peek(), [created]);
});

test("addWord throws when the service fails", async () => {
  const model = createVociListModel({ createVoci: failing });

  await assert.rejects(model.addWord({ original: "talo", translations: [{ text: "house" }] }), /offline/);
  assert.deepEqual(model.vocis.peek(), []);
});

test("contains matches word and part of speech, a missing one is none", async () => {
  const model = createVociListModel({
    getVocis: async () => [...words, { id: "2", original: "kuusi", pos: "noun", translations: [{ text: "spruce" }] }],
  });
  await model.load();

  assert.equal(model.contains("danke", null), true);
  assert.equal(model.contains("danke", "noun"), false);
  assert.equal(model.contains("kuusi", "noun"), true);
  assert.equal(model.contains("kuusi", "num"), false);
});

const talo = {
  id: "3",
  original: "talo",
  pos: "noun",
  translations: [{ text: "house" }, { text: "building" }, { text: "home" }],
};

test("a word shows its first translation, the others behind a toggle", async () => {
  const model = createVociListModel({ getVocis: async () => [...words, talo] });
  await model.load();
  const [danke] = words;

  assert.equal(model.mainTranslation(talo), "house");
  assert.deepEqual(model.otherTranslations(talo).map((t) => t.text), ["building", "home"]);
  assert.equal(model.hasMoreTranslations(talo), true);
  assert.equal(model.hasMoreTranslations(danke), false);
  assert.equal(model.isExpanded("3"), false);
  assert.equal(model.moreLabel(talo), "+2 more");

  model.toggleTranslations("3");
  assert.equal(model.isExpanded("3"), true);
  assert.equal(model.isExpanded("1"), false);
  assert.equal(model.moreLabel(talo), "Show less");

  model.toggleTranslations("3");
  assert.equal(model.isExpanded("3"), false);

  model.toggleTranslations("3");
  model.clear();
  assert.equal(model.isExpanded("3"), false);
});

test("shownForms carries the main translation", async () => {
  const model = createVociListModel({}, { forms: async () => [] });
  await model.showForms(talo);
  assert.equal(model.shownForms().translation, "house");
});

test("showForms loads every part of speech of a saved word once", async () => {
  const calls = [];
  const model = createVociListModel(
    {},
    {
      forms: async (lang, word) => {
        calls.push([lang, word]);
        return [
          { word: "kuusi", pos: "noun", forms: [{ form: "kuusi", tags: ["nominative", "singular"] }] },
          { word: "kuusi", pos: "num", forms: [{ form: "kuudet", tags: ["nominative", "plural"] }] },
        ];
      },
    },
  );
  const voci = { id: "1", original: "kuusi", translations: [{ text: "spruce" }] };

  await model.showForms(voci);
  const { forms } = model.shownForms();

  assert.equal(model.shownForms().voci, voci);
  assert.deepEqual(forms.posOptions(), ["noun", "num"]);
  assert.equal(forms.selectedPos(), "noun");
  assert.equal(forms.isLookedUp("kuusi"), true);

  model.closeForms();
  assert.equal(model.shownForms(), null);
  await model.showForms(voci);
  assert.equal(model.shownForms().forms, forms);
  assert.deepEqual(calls, [["fi", "kuusi"]]);
});

test("clear closes the forms", async () => {
  const model = createVociListModel({}, { forms: async () => [] });
  await model.showForms({ id: "1", original: "talo", translations: [{ text: "house" }] });

  model.clear();

  assert.equal(model.shownForms(), null);
});

test("edit replaces the saved word in the list", async () => {
  const list = [
    { id: "1", original: "danke", translations: [{ text: "kiitos" }], level: 2 },
    { id: "2", original: "Haus", translations: [{ text: "talo" }], level: 1 },
  ];
  const model = createVociListModel({
    getVocis: async () => list,
    updateVoci: async (id, voci) => ({ ...list.find((w) => w.id === id), ...voci }),
  });
  await model.load();

  model.edit.open(list[0]);
  model.edit.original.update("Danke");
  await model.edit.save();

  assert.deepEqual(model.vocis.peek(), [
    {
      id: "1",
      original: "Danke",
      pos: null,
      ipa: null,
      grammar: null,
      translations: [{ text: "kiitos", note: null, labels: [] }],
      level: 2,
      examples: [],
      tags: [],
    },
    list[1],
  ]);
  assert.equal(model.contains("Danke", null), true);
});

test("clear closes the editor", () => {
  const model = createVociListModel({});
  model.edit.open({ id: "1", original: "talo", translations: [{ text: "house" }] });

  model.clear();

  assert.equal(model.edit.editing.peek(), null);
});

const word = (original, extra = {}) => ({
  id: original,
  original,
  translations: [{ text: `${original} (en)` }],
  level: 1,
  createdAt: "2026-01-01T00:00:00Z",
  ...extra,
});
/** the originals of a group of words, or of a group of headwords from the model */
const originals = (group) => (group.vocis ?? group.headwords).map((v) => v.original);
/** local time, as the user sees it */
const at = (y, m, d, h = 0, min = 0, s = 0, ms = 0) =>
  new Date(y, m - 1, d, h, min, s, ms).toISOString();

test("groupByLetter groups in Finnish order with non-letters last", () => {
  const groups = groupByLetter(
    ["öljy", "talo", "Äiti", "äänestää", "avain", "Åland", "3D", "-ko", "Talvi", "zeta"].map((w) =>
      word(w),
    ),
  );
  assert.deepEqual(
    groups.map((g) => g.label),
    ["A", "T", "Z", "Å", "Ä", "Ö", "#"],
  );
  assert.deepEqual(originals(groups[1]), ["talo", "Talvi"]);
  assert.deepEqual(originals(groups[4]), ["Äiti", "äänestää"]); // ä sorts after i, like after z
  assert.deepEqual(originals(groups[6]), ["-ko", "3D"]);
});

test("groupByAdded puts each word into the first period it fits, newest first", () => {
  const now = new Date(2026, 11, 17, 15); // Thursday
  const added = {
    today: at(2026, 12, 17, 0), // exactly midnight
    lateYesterday: at(2026, 12, 16, 23, 59, 59, 999),
    monday: at(2026, 12, 14),
    sunday: at(2026, 12, 13, 23, 59),
    lastMonday: at(2026, 12, 7),
    firstOfMonth: at(2026, 12, 1),
    endOfNovember: at(2026, 11, 30, 23, 59),
    newYear: at(2026, 1, 1),
    newYearsEve: at(2025, 12, 31, 23, 59),
    old: at(2024, 6, 1),
  };
  const vocis = Object.entries(added).map(([w, createdAt]) => word(w, { createdAt }));

  const groups = groupByAdded(vocis, now);

  assert.deepEqual(
    groups.map((g) => [g.label, originals(g)]),
    [
      ["Today", ["today"]],
      ["Yesterday", ["lateYesterday"]],
      ["This week", ["monday"]],
      ["Last week", ["sunday", "lastMonday"]],
      ["This month", ["firstOfMonth"]],
      ["This year", ["endOfNovember", "newYear"]],
      ["2025", ["newYearsEve"]],
      ["2024", ["old"]],
    ],
  );
});

test("groupByAdded on a Monday: yesterday wins over last week, this week is just today", () => {
  const monday = new Date(2026, 11, 14, 9);
  const groups = groupByAdded(
    [
      word("sunday", { createdAt: at(2026, 12, 13, 12) }),
      word("saturday", { createdAt: at(2026, 12, 12, 12) }),
      word("today", { createdAt: at(2026, 12, 14, 8) }),
    ],
    monday,
  );
  assert.deepEqual(
    groups.map((g) => [g.label, originals(g)]),
    [
      ["Today", ["today"]],
      ["Yesterday", ["sunday"]],
      ["Last week", ["saturday"]],
    ],
  );
});

test("groupByAdded puts last December under its year once a new year starts", () => {
  const groups = groupByAdded(
    [word("december", { createdAt: at(2026, 12, 20) })],
    new Date(2027, 0, 2, 12), // Saturday 2 January
  );
  assert.deepEqual(
    groups.map((g) => g.label),
    ["2026"],
  );
});

test("groupByLevel goes from level 1 up, A–Z inside, without empty levels", () => {
  const groups = groupByLevel([
    word("talo", { level: 3 }),
    word("vesi", { level: 1 }),
    word("auto", { level: 3 }),
  ]);
  assert.deepEqual(
    groups.map((g) => [g.key, originals(g)]),
    [
      ["level-1", ["vesi"]],
      ["level-3", ["auto", "talo"]],
    ],
  );
  assert.equal(groups[0].label, "Level 1 · Unknown");
});

test("search matches word or any of its translations, ignoring case", () => {
  const vocis = [
    word("Talo", { translations: [{ text: "house" }, { text: "Building" }] }),
    word("vesi", { translations: [{ text: "water" }] }),
  ];
  assert.deepEqual(search(vocis, " TAL "), [vocis[0]]);
  assert.deepEqual(search(vocis, "Wat"), [vocis[1]]);
  assert.deepEqual(search(vocis, "buil"), [vocis[0]]);
  assert.deepEqual(search(vocis, "  "), vocis);
  // the word and a translation are separate, a query across both does not match
  assert.deepEqual(search(vocis, "talohouse"), []);
});

test("groups combine search and the selected sort, emptyMessage explains an empty list", async () => {
  const list = [
    word("talo", { translations: [{ text: "house" }], level: 2 }),
    word("tuli", { translations: [{ text: "fire" }], level: 1 }),
    word("vesi", { translations: [{ text: "water" }], level: 2 }),
  ];
  const model = createVociListModel({ getVocis: async () => list });
  assert.equal(model.emptyMessage(), "No words yet. Add one or look one up.");
  await model.load();

  assert.equal(model.isSort("letter"), true);
  assert.deepEqual(
    model.groups().map((g) => [g.label, originals(g)]),
    [
      ["T", ["talo", "tuli"]],
      ["V", ["vesi"]],
    ],
  );

  model.query.update("e"); // house, fire, vesi/water
  model.selectSort("level");
  assert.deepEqual(
    model.groups().map((g) => [g.key, originals(g)]),
    [
      ["level-1", ["tuli"]],
      ["level-2", ["talo", "vesi"]],
    ],
  );
  assert.equal(model.emptyMessage(), null);

  model.query.update("xyz");
  assert.deepEqual(model.groups(), []);
  assert.equal(model.emptyMessage(), "No words match your search.");
  assert.equal(model.count(), 3);
});

test("the timeline reloads after a word is added or deleted, once it was loaded", async () => {
  let loads = 0;
  const model = createVociListModel({
    getVocis: async () => [],
    getLevelChanges: async () => {
      loads++;
      return [];
    },
    createVoci: async (voci) => ({ id: "9", ...voci }),
    deleteVoci: async () => {},
  });
  await model.addWord({ original: "talo", translations: [{ text: "house" }] });
  assert.equal(loads, 0); // not shown yet, so not loaded

  await model.timeline.load();
  await model.addWord({ original: "vesi", translations: [{ text: "water" }] });
  await model.remove("9");
  await new Promise((resolve) => setTimeout(resolve));

  assert.equal(loads, 3);
});

test("openAdd adds the word from the modal to the list", async () => {
  let sent;
  const model = createVociListModel({
    getVocis: async () => [],
    createVoci: async (voci) => {
      sent = voci;
      return { id: "9", ...voci, level: 1, createdAt: "2026-12-10T10:00:00Z" };
    },
  });
  model.openAdd();
  assert.equal(model.edit.isNew(), true);
  model.edit.original.update(" talo ");
  model.edit.translations.peek()[0].text.update("house");

  await model.edit.save();

  assert.deepEqual(sent, {
    original: "talo",
    pos: null,
    ipa: null,
    grammar: null,
    translations: [{ text: "house", note: null, labels: [] }],
    examples: [],
    tags: [],
  });
  assert.deepEqual(
    model.vocis.peek().map((v) => v.id),
    ["9"],
  );
  assert.equal(model.edit.editing.peek(), null);
});

test("a word's headline has its grammar line and its main translation with note and labels", () => {
  const model = createVociListModel({});
  const kuusi = {
    id: "k",
    original: "kuusi",
    pos: "num",
    ipa: "/ˈkuːsi/",
    grammar: { kotusType: 27, genitive: "kuuden", partitive: "kuutta", pluralPartitive: "kuusia" },
    translations: [{ text: "six", note: null, labels: ["colloquial"] }],
  };

  assert.deepEqual(model.grammarLine(kuusi), ["numeral", "kuuden, kuutta, kuusia", "Kotus 27"]);
  assert.deepEqual(model.firstTranslation(kuusi), { text: "six", note: null, labels: "colloquial" });
});

test("the editor of the word list fills from the dictionary it was given", async () => {
  const entry = { word: "talo", lemma: "talo", pos: "noun", ipa: "/ˈtɑlo/", grammar: { kotusType: 1 }, glosses: [] };
  const model = createVociListModel({}, { forms: async () => [], lookup: async () => [entry] });
  model.openAdd();
  model.edit.original.update("talo");

  await model.edit.fillFromDictionary();

  assert.equal(model.edit.ipa.peek(), "/ˈtɑlo/");
  assert.equal(model.edit.pos.peek(), "noun");
});

/** abc -> d, e as sense 0 and abc -> f as sense 1, plus another word */
const senses = () => [
  word("x", { original: "abc", translations: [{ text: "f" }], sensePosition: 1, level: 2, createdAt: at(2026, 3, 1) }),
  word("aamu", { createdAt: at(2026, 1, 1) }),
  word("y", {
    original: "abc",
    translations: [{ text: "d" }, { text: "e" }],
    sensePosition: 0,
    level: 1,
    createdAt: at(2026, 2, 1),
  }),
];

const headwords = (model) =>
  model.groups().map((g) => [g.key, g.headwords.map((h) => [h.original, h.senses.map((s) => s.id)])]);

test("withHeadwords puts the senses of a word under one headword, in their order", () => {
  assert.deepEqual(
    withHeadwords({ key: "A", label: "A", vocis: senses() }).headwords.map((h) => [
      h.original,
      h.senses.map((s) => s.id),
    ]),
    [
      ["abc", ["y", "x"]],
      ["aamu", ["aamu"]],
    ],
  );
});

test("the senses of a word share a headword in every sort, and keep their numbers", async () => {
  const model = createVociListModel({ getVocis: async () => senses() }, undefined, () => new Date(2026, 5, 1));
  await model.load();
  const [first, second] = [model.vocis.peek()[2], model.vocis.peek()[0]];

  assert.deepEqual(headwords(model), [["A", [["aamu", ["aamu"]], ["abc", ["y", "x"]]]]]);

  model.selectSort("added");
  assert.deepEqual(headwords(model), [["this-year", [["abc", ["y", "x"]], ["aamu", ["aamu"]]]]]);

  model.selectSort("level"); // the senses are at different levels, so in different groups
  assert.deepEqual(headwords(model), [
    ["level-1", [["aamu", ["aamu"]], ["abc", ["y"]]]],
    ["level-2", [["abc", ["x"]]]],
  ]);
  assert.equal(model.senseNumber(first), 1);
  assert.equal(model.senseNumber(second), 2);
  assert.equal(model.isNumbered(second), true);
  assert.equal(model.isNumbered(model.vocis.peek()[1]), false);

  model.query.update("f"); // only the second sense matches; it stays number 2
  model.selectSort("letter");
  assert.deepEqual(headwords(model), [["A", [["abc", ["x"]]]]]);
  assert.equal(model.senseNumber(second), 2);
});

test("a headword shows the grammar its senses share, otherwise each sense shows its own", async () => {
  const noun = { kotusType: 24, genitive: "kuusen" };
  const list = [
    word("1", { original: "kuusi", pos: "noun", ipa: "/ˈkuːsi/", grammar: noun, sensePosition: 0 }),
    word("2", { original: "kuusi", pos: "noun", grammar: noun, sensePosition: 1 }),
  ];
  const model = createVociListModel({ getVocis: async () => list });
  await model.load();
  const [headword] = model.groups()[0].headwords;

  assert.equal(model.headwordIpa(headword), "/ˈkuːsi/");
  assert.deepEqual(model.headwordGrammar(headword), ["noun", "kuusen", "Kotus 24"]);
  assert.deepEqual(model.senseGrammar(list[1]), []);

  model.vocis.update([list[0], { ...list[1], pos: "num", grammar: { kotusType: 27 } }]);
  assert.deepEqual(model.headwordGrammar(headword), []);
  assert.deepEqual(model.senseGrammar(model.vocis.peek()[1]), ["numeral", "Kotus 27"]);
});

test("a sense with two translations can be split, a later sense merged into the first", async () => {
  const model = createVociListModel({ getVocis: async () => senses() });
  await model.load();
  const [second, aamu, first] = model.vocis.peek();

  assert.equal(model.canSplit(first), true);
  assert.equal(model.canSplit(second), false);
  assert.equal(model.mergeTarget(second), first);
  assert.equal(model.mergeTarget(first), null);
  assert.equal(model.mergeTarget(aamu), null);
});

test("split replaces the word, adds the new sense and refreshes the timeline", async () => {
  const calls = [];
  let timelineLoads = 0;
  const abc = word("1", { original: "abc", translations: [{ text: "d" }, { text: "e" }, { text: "f" }] });
  const model = createVociListModel({
    getVocis: async () => [abc],
    getLevelChanges: async () => {
      timelineLoads++;
      return [];
    },
    splitVoci: async (id, positions) => {
      calls.push([id, positions]);
      return {
        source: { ...abc, translations: [{ text: "d" }, { text: "e" }] },
        created: word("2", { original: "abc", translations: [{ text: "f" }], sensePosition: 1 }),
      };
    },
  });
  await model.load();
  await model.timeline.load();
  model.openSplit(abc);
  model.splitter.toggle(2);

  await model.splitter.next();

  assert.deepEqual(calls, [["1", [2]]]);
  assert.deepEqual(
    model.vocis.peek().map((v) => [v.id, v.translations.map((t) => t.text)]),
    [
      ["1", ["d", "e"]],
      ["2", ["f"]],
    ],
  );
  assert.equal(model.splitter.isChoosing(), false); // on to the example sentences of both senses
  assert.deepEqual(
    model.splitter.drafts.peek().map((d) => d.voci.id),
    ["1", "2"],
  );
  assert.equal(timelineLoads, 2);
});

test("merge replaces the word, drops the other sense and keeps an error on failure", async () => {
  const list = senses();
  const model = createVociListModel({
    getVocis: async () => list,
    mergeVoci: async (id, otherId) => {
      assert.deepEqual([id, otherId], ["y", "x"]);
      return { ...list[2], translations: [{ text: "d" }, { text: "e" }, { text: "f" }] };
    },
  });
  await model.load();

  await model.merge("y", "x");

  assert.deepEqual(
    model.vocis.peek().map((v) => [v.id, v.level, v.translations.length]),
    [
      ["aamu", 1, 1],
      ["y", 1, 3],
    ],
  );

  const offline = createVociListModel({ getVocis: async () => list, mergeVoci: failing });
  await offline.load();
  await offline.merge("y", "x");
  assert.equal(offline.error.peek(), "offline");
  assert.equal(offline.vocis.peek().length, 3);
});


test("each sense of a split word needs an example, added right in its card", async () => {
  const list = senses();
  list[2] = { ...list[2], examples: ["Abc on d."] };
  const added = [];
  const model = createVociListModel(
    {
      getVocis: async () => list,
      addExample: async (id, sentence) => {
        added.push([id, sentence]);
        return { ...list.find((v) => v.id === id), examples: [sentence] };
      },
    },
    undefined,
    undefined,
    { available: () => true, suggestExample: async () => ({ sentence: "Abc on f.", translation: "Abc is f." }) },
  );
  await model.load();
  const [second, aamu, first] = model.vocis.peek();

  assert.equal(model.needsExample(second), true);
  assert.equal(model.needsExample(first), false); // has one
  assert.equal(model.needsExample(aamu), false); // only one sense
  assert.equal(model.canSuggestExamples(), true);

  model.addExampleTo(second);
  assert.equal(model.edit.editing.peek(), null); // not the whole editor
  const draft = model.draftFor(second);
  assert.equal(draft.meaning, "f");
  assert.equal(model.draftFor(first), null);

  draft.sentence.update("Abc on f!");
  await model.saveDraft();
  assert.deepEqual(added, [["x", "Abc on f!"]]);
  assert.equal(model.draftFor(second), null);
  assert.equal(model.needsExample(model.vocis.peek()[0]), false);

  await model.suggestExampleFor(first);
  assert.equal(model.draftFor(first).sentence.peek(), "Abc on f.");
  model.closeDraft();
  assert.equal(model.draftFor(first), null);
  assert.equal(createVociListModel({}).canSuggestExamples(), false);
});

const tagged = [
  { id: "1", original: "leipä", translations: [{ text: "bread" }], level: 1, tags: ["food"] },
  { id: "2", original: "juusto", translations: [{ text: "cheese" }], level: 1, tags: ["dairy", "food"] },
  { id: "3", original: "toimisto", translations: [{ text: "office" }], level: 1, tags: ["work"] },
  { id: "4", original: "talo", translations: [{ text: "house" }], level: 1 },
];

/** the originals of the shown words */
const shownOriginals = (model) =>
  model.groups().flatMap((group) => group.headwords.map((headword) => headword.original));

test("filterTags are the tags of the words, sorted", async () => {
  const model = createVociListModel({ getVocis: async () => tagged });
  await model.load();
  assert.deepEqual(model.filterTags(), ["dairy", "food", "work"]);
});

test("a word is shown when it has all selected tags, and the search still applies", async () => {
  const model = createVociListModel({ getVocis: async () => tagged });
  await model.load();
  assert.equal(shownOriginals(model).length, 4);

  model.toggleTag("food");
  assert.equal(model.isTagSelected("food"), true);
  assert.deepEqual(shownOriginals(model).sort(), ["juusto", "leipä"]);

  model.toggleTag("dairy");
  assert.deepEqual(shownOriginals(model), ["juusto"]);

  model.toggleTag("dairy");
  model.query.update("bread");
  assert.deepEqual(shownOriginals(model), ["leipä"]);

  model.query.update("office");
  assert.deepEqual(shownOriginals(model), []);
  assert.equal(model.emptyMessage(), "No words match your search and tags.");

  model.toggleTag("food");
  assert.equal(model.isTagSelected("food"), false);
  assert.deepEqual(shownOriginals(model), ["toimisto"]);
});

test("a selected tag no word has any more stays to unselect, clear resets the filter", async () => {
  const model = createVociListModel({ getVocis: async () => tagged });
  await model.load();
  model.toggleTag("gone");
  assert.deepEqual(model.filterTags(), ["dairy", "food", "gone", "work"]);

  model.clear();
  assert.deepEqual(model.selectedTags.peek(), []);
});

test("the word editor sends the tags, the list shows the saved word's tags, and known tags reload", async () => {
  let sent;
  let loads = 0;
  const model = createVociListModel({
    getVocis: async () => tagged,
    getTags: async () => {
      loads++;
      return [{ name: "food", words: 2, phrases: 0 }];
    },
    updateVoci: async (id, voci) => {
      sent = voci;
      return { ...tagged.find((v) => v.id === id), ...voci, tags: [...voci.tags].sort() };
    },
  });
  await model.load();

  model.edit.open(tagged[0]);
  await Promise.resolve();
  assert.deepEqual(model.edit.tags.tags.peek(), ["food"]);
  model.edit.tags.input("Bakery,");
  await model.edit.save();

  assert.deepEqual(sent.tags, ["food", "bakery"]);
  assert.deepEqual(model.vocis.peek()[0].tags, ["bakery", "food"]);
  assert.deepEqual(model.filterTags(), ["bakery", "dairy", "food", "work"]);
  assert.equal(loads, 2); // once when the editor opened, once after the save
});

test("the A–Z index is shown for the letter groups only and follows the search", async () => {
  const list = [word("talo", { translations: [{ text: "house" }] }), word("vesi", { translations: [{ text: "water" }] })];
  const model = createVociListModel({ getVocis: async () => list });
  assert.equal(model.letterIndex.shown(), false); // no words yet
  await model.load();
  const withWords = () => model.letterIndex.letters().filter((l) => l.hasWords).map((l) => l.letter);

  assert.equal(model.letterIndex.shown(), true);
  assert.deepEqual(withWords(), ["T", "V"]);
  model.query.update("water");
  assert.deepEqual(withWords(), ["V"]);

  model.selectSort("added");
  assert.equal(model.letterIndex.shown(), false);
  model.selectSort("letter");
  assert.equal(model.letterIndex.shown(), true);

  model.letterIndex.jumpTo("V");
  model.clear();
  assert.equal(model.letterIndex.current.peek(), null);
});

test("a long group is limited, but groups and count cover all words", async () => {
  const many = Array.from({ length: 12 }, (_, i) => word(`talo${i}`));
  const model = createVociListModel({ getVocis: async () => many });
  await model.load();

  const [group] = model.groups();
  assert.equal(model.count(), 12);
  assert.equal(group.headwords.length, 12);
  assert.equal(model.groupLimit.first(group).length, 10);
  assert.equal(model.groupLimit.rest(group).length, 2);
});

test("an open group stays open while searching and adding, and closes on clear and when the page is reopened", async () => {
  const model = createVociListModel({
    getVocis: async () => [word("talo")],
    createVoci: async (voci) => word(voci.original),
  });
  await model.load();

  model.groupLimit.toggle("T");
  model.query.update("ta");
  await model.addWord({ original: "tie", translations: [] });
  assert.equal(model.groupLimit.isOpen("T"), true);

  await model.load();
  assert.equal(model.groupLimit.isOpen("T"), false);

  model.groupLimit.toggle("T");
  model.clear();
  assert.equal(model.groupLimit.isOpen("T"), false);
});
