import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createVociListModel,
  groupByAdded,
  groupByLetter,
  groupByLevel,
  search,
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
const originals = (group) => group.vocis.map((v) => v.original);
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
