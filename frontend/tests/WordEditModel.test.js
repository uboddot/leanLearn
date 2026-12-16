import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_EXAMPLES, MAX_TRANSLATIONS, createWordEditor } from "../models/WordEditModel.js";

const danke = { id: "1", original: "danke", pos: null, translations: [{ text: "kiitos" }], level: 3 };

/** the texts in the translation inputs */
const texts = (model) => model.translations.peek().map((t) => t.text.peek());

/** a translation as save sends it */
const tr = (text, note = null, labels = []) => ({ text, note, labels });

function editor(updateVoci, saved = []) {
  return createWordEditor({ updateVoci }, (updated) => saved.push(updated));
}

test("open fills the inputs with the word, close clears editing and error", () => {
  const model = editor();
  model.open(danke);
  assert.equal(model.editing.peek(), danke);
  assert.equal(model.original.peek(), "danke");
  assert.deepEqual(texts(model), ["kiitos"]);

  model.error.update("old error");
  model.close();
  assert.equal(model.editing.peek(), null);
  assert.equal(model.error.peek(), null);
});

test("openNew starts empty and save creates the word instead of updating one", async () => {
  const calls = [];
  const created = [];
  const saved = [];
  const model = createWordEditor(
    {
      createVoci: async (voci) => {
        calls.push(["create", voci]);
        return { id: "7", ...voci, level: 1 };
      },
      updateVoci: async () => calls.push(["update"]),
    },
    (updated) => saved.push(updated),
    (word) => created.push(word),
  );
  model.openNew();
  assert.equal(model.isNew(), true);
  assert.equal(model.original.peek(), "");
  assert.deepEqual(model.examples.peek(), []);
  assert.equal(model.canSave(), false);

  model.original.update(" talo ");
  model.translations.peek()[0].text.update("house");
  model.addExample();
  model.examples.peek()[0].update(" Talo on iso. ");
  await model.save();

  assert.deepEqual(calls, [
    [
      "create",
      { original: "talo", pos: null, ipa: null, grammar: null, translations: [tr("house")], examples: ["Talo on iso."], tags: [] },
    ],
  ]);
  assert.deepEqual(
    created.map((w) => w.id),
    ["7"],
  );
  assert.deepEqual(saved, []);
  assert.equal(model.editing.peek(), null);
  assert.equal(model.isNew(), false);
});

test("a failed create keeps the new word open with the error", async () => {
  const model = createWordEditor(
    {
      createVoci: async () => {
        throw new Error("offline");
      },
    },
    () => {},
  );
  model.openNew();
  model.original.update("talo");
  model.translations.peek()[0].text.update("house");

  await model.save();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.isNew(), true);
  assert.equal(model.original.peek(), "talo");
});

test("open of a saved word is not new", () => {
  const model = editor();
  model.open(danke);
  assert.equal(model.isNew(), false);
});

test("save sends the trimmed text, hands over the result and closes", async () => {
  const calls = [];
  const saved = [];
  const model = editor(async (id, voci) => {
    calls.push([id, voci]);
    return { ...danke, ...voci };
  }, saved);
  model.open(danke);
  model.original.update(" Danke ");
  model.translations.peek()[0].text.update("kiitos paljon ");

  await model.save();

  const sent = { original: "Danke", pos: null, ipa: null, grammar: null, translations: [tr("kiitos paljon")], examples: [], tags: [] };
  assert.deepEqual(calls, [["1", sent]]);
  assert.deepEqual(saved, [
    { ...danke, ...sent },
  ]);
  assert.equal(model.editing.peek(), null);
  assert.equal(model.busy.peek(), false);
});

test("save of an unchanged word closes without a request", async () => {
  let called = false;
  const model = editor(async () => {
    called = true;
  });
  model.open(danke);
  model.original.update(" danke ");

  await model.save();

  assert.equal(called, false);
  assert.equal(model.editing.peek(), null);
});

test("save does nothing when an input is blank", async () => {
  let called = false;
  const model = editor(async () => {
    called = true;
  });
  model.open(danke);
  model.translations.peek()[0].text.update("  ");

  assert.equal(model.canSave(), false);
  await model.save();

  assert.equal(called, false);
  assert.equal(model.editing.peek(), danke);
});

test("save keeps the editor open and sets error on failure", async () => {
  const saved = [];
  const model = editor(async () => {
    throw new Error("offline");
  }, saved);
  model.open(danke);
  model.original.update("bitte");

  await model.save();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.editing.peek(), danke);
  assert.equal(model.original.peek(), "bitte");
  assert.deepEqual(saved, []);
  assert.equal(model.busy.peek(), false);
});

test("open clears an error from before", async () => {
  const model = editor(async () => {
    throw new Error("offline");
  });
  model.open(danke);
  model.original.update("bitte");
  await model.save();

  model.open(danke);

  assert.equal(model.error.peek(), null);
  assert.equal(model.original.peek(), "danke");
});

const withExamples = { ...danke, examples: ["Danke schön!", "Nein, danke."] };

test("open fills one input per example sentence", () => {
  const model = editor();
  model.open(withExamples);
  assert.deepEqual(
    model.examples.peek().map((e) => e.peek()),
    ["Danke schön!", "Nein, danke."],
  );

  model.open(danke); // a word without examples
  assert.deepEqual(model.examples.peek(), []);
});

test("save sends the examples in order, trimmed and without blank ones", async () => {
  const calls = [];
  const model = editor(async (id, voci) => {
    calls.push(voci.examples);
    return { ...withExamples, ...voci };
  });
  model.open(withExamples);
  const [first, second] = model.examples.peek();
  first.update(" Vielen Dank! ");
  model.addExample(); // left blank
  model.addExample();
  model.examples.peek().at(-1).update("Danke, gut.");
  model.removeExample(second);

  await model.save();

  assert.deepEqual(calls, [["Vielen Dank!", "Danke, gut."]]);
  assert.equal(model.editing.peek(), null);
});

test("save of unchanged examples closes without a request, a removed one is a change", async () => {
  let calls = 0;
  const model = editor(async (id, voci) => {
    calls++;
    return { ...withExamples, ...voci };
  });
  model.open(withExamples);
  model.addExample(); // blank, so dropped
  await model.save();
  assert.equal(calls, 0);

  model.open(withExamples);
  model.removeExample(model.examples.peek()[0]);
  await model.save();
  assert.equal(calls, 1);
});

test("addExample stops at the maximum the backend accepts", () => {
  const model = editor();
  model.open(danke);
  for (let i = 0; i < MAX_EXAMPLES + 3; i++) model.addExample();
  assert.equal(model.examples.peek().length, MAX_EXAMPLES);
  assert.equal(model.canAddExample(), false);
});

const talo = {
  id: "2",
  original: "talo",
  pos: "noun",
  translations: [{ text: "house" }, { text: "building" }, { text: "home" }],
  examples: [],
  level: 2,
};

test("open fills one input per translation in order, and the part of speech", () => {
  const model = editor();
  model.open(talo);
  assert.deepEqual(texts(model), ["house", "building", "home"]);
  assert.equal(model.pos.peek(), "noun");

  model.open(danke);
  assert.equal(model.pos.peek(), "");
});

test("openNew starts with one empty translation input", () => {
  const model = editor();
  model.openNew();
  assert.deepEqual(texts(model), [""]);
  assert.equal(model.pos.peek(), "");
});

test("moveTranslation swaps with the neighbour and save sends the new order", async () => {
  const calls = [];
  const model = editor(async (id, voci) => {
    calls.push(voci);
    return { ...talo, ...voci };
  });
  model.open(talo);
  const [house, building, home] = model.translations.peek();

  model.moveTranslation(building, -1); // building becomes the main one
  model.moveTranslation(house, 1);
  assert.deepEqual(texts(model), ["building", "home", "house"]);
  model.moveTranslation(building, -1); // already first
  model.moveTranslation(house, 1); // already last
  assert.deepEqual(texts(model), ["building", "home", "house"]);
  assert.equal(model.canMoveTranslation(home, -1), true);
  assert.equal(model.canMoveTranslation(building, -1), false);
  assert.equal(model.canMoveTranslation(house, 1), false);

  await model.save();

  assert.deepEqual(calls, [
    {
      original: "talo",
      pos: "noun",
      ipa: null,
      grammar: null,
      translations: [tr("building"), tr("home"), tr("house")],
      examples: [],
      tags: [],
    },
  ]);
});

test("addTranslation and removeTranslation change the list; the last input stays", () => {
  const model = editor();
  model.open(danke);
  assert.equal(model.canRemoveTranslation(), false);
  model.removeTranslation(model.translations.peek()[0]);
  assert.deepEqual(texts(model), ["kiitos"]);

  model.addTranslation();
  model.translations.peek()[1].text.update("danke");
  assert.deepEqual(texts(model), ["kiitos", "danke"]);
  assert.equal(model.canRemoveTranslation(), true);

  model.removeTranslation(model.translations.peek()[0]);
  assert.deepEqual(texts(model), ["danke"]);
});

test("addTranslation stops at the maximum the backend accepts", () => {
  const model = editor();
  model.open(danke);
  for (let i = 0; i < MAX_TRANSLATIONS + 3; i++) model.addTranslation();
  assert.equal(model.translations.peek().length, MAX_TRANSLATIONS);
  assert.equal(model.canAddTranslation(), false);
});

test("canSave needs the word and at least one translation that is not blank", () => {
  const model = editor();
  model.openNew();
  model.original.update("talo");
  assert.equal(model.canSave(), false);

  model.addTranslation();
  model.translations.peek()[1].text.update(" house ");
  assert.equal(model.canSave(), true);

  model.original.update(" ");
  assert.equal(model.canSave(), false);
});

test("save drops blank translations and trims the others and the part of speech", async () => {
  const calls = [];
  const model = editor(async (id, voci) => {
    calls.push(voci);
    return { ...talo, ...voci };
  });
  model.open(talo);
  model.translations.peek()[0].text.update("  ");
  model.translations.peek()[1].text.update(" building ");
  model.addTranslation(); // left blank
  model.pos.update(" verb ");

  await model.save();

  assert.deepEqual(calls[0].translations, [tr("building"), tr("home")]);
  assert.equal(calls[0].pos, "verb");
});

test("save sends a blank part of speech as none", async () => {
  const calls = [];
  const model = editor(async (id, voci) => {
    calls.push(voci);
    return { ...talo, ...voci };
  });
  model.open(talo);
  model.pos.update("  ");

  await model.save();

  assert.equal(calls[0].pos, null);
});

test("save of unchanged translations closes without a request, a new order is a change", async () => {
  let calls = 0;
  const model = editor(async (id, voci) => {
    calls++;
    return { ...talo, ...voci };
  });
  model.open(talo);
  model.addTranslation(); // blank, so dropped
  await model.save();
  assert.equal(calls, 0);

  model.open(talo);
  model.moveTranslation(model.translations.peek()[2], -1);
  await model.save();
  assert.equal(calls, 1);
});

const tulla = {
  id: "3",
  original: "tulla",
  pos: "verb",
  ipa: "/ˈtulːɑˣ/",
  grammar: { kotusType: 67, verbGroup: 3, stem: "tule", pastParticiple: "tullut" },
  translations: [
    { text: "to come", note: null, labels: ["intransitive"] },
    { text: "to become", note: "with translative", labels: [] },
  ],
  examples: [],
  level: 1,
};

test("open fills a note per translation and keeps its labels, which save sends back", async () => {
  const calls = [];
  const model = editor(async (id, voci) => {
    calls.push(voci);
    return { ...tulla, ...voci };
  });
  model.open(tulla);
  const [come, become] = model.translations.peek();
  assert.equal(come.note.peek(), "");
  assert.equal(become.note.peek(), "with translative");
  assert.equal(model.labelsOf(come), "intransitive");
  assert.equal(model.labelsOf(become), "");

  come.note.update(" move nearer ");
  become.note.update("  ");
  await model.save();

  assert.deepEqual(calls[0].translations, [
    tr("to come", "move nearer", ["intransitive"]),
    tr("to become"),
  ]);
  assert.equal(calls[0].ipa, "/ˈtulːɑˣ/");
  assert.deepEqual(calls[0].grammar, tulla.grammar);
});

test("save of an unchanged word with notes, labels and grammar closes without a request", async () => {
  let calls = 0;
  const model = editor(async () => calls++);
  model.open(tulla);
  await model.save();
  assert.equal(calls, 0);

  model.open(tulla);
  model.translations.peek()[0].note.update("move nearer");
  await model.save();
  assert.equal(calls, 1);
});

test("a new translation has no note and no labels", () => {
  const model = editor();
  model.open(danke);
  model.addTranslation();
  const added = model.translations.peek()[1];
  assert.equal(added.note.peek(), "");
  assert.deepEqual(added.labels, []);
});

test("the grammar is shown without the part of speech and can be cleared with the IPA", async () => {
  const calls = [];
  const model = editor(async (id, voci) => {
    calls.push(voci);
    return { ...tulla, ...voci };
  });
  model.open(tulla);
  assert.deepEqual(model.grammarParts(), ["type 3", "stem tule-", "pp. tullut", "Kotus 67"]);
  assert.equal(model.hasDictionaryInfo(), true);

  model.clearDictionaryInfo();
  assert.deepEqual(model.grammarParts(), []);
  assert.equal(model.hasDictionaryInfo(), false);
  await model.save();

  assert.equal(calls[0].ipa, null);
  assert.equal(calls[0].grammar, null);
});

test("posOptions offer none and the common parts of speech, plus the word's own one", () => {
  const model = editor();
  model.open(talo);
  const options = model.posOptions();
  assert.deepEqual(options[0], { value: "", label: "—" });
  assert.deepEqual(
    options.find((o) => o.value === "adj"),
    { value: "adj", label: "adjective" },
  );
  assert.equal(options.filter((o) => o.value === "noun").length, 1);

  model.open({ ...talo, pos: "suffix" });
  assert.deepEqual(model.posOptions().at(-1), { value: "suffix", label: "suffix" });
});

const kuusi = [
  { word: "kuusi", lemma: "kuusi", pos: "noun", ipa: "/ˈkuːsi/", grammar: { kotusType: 24 }, glosses: [] },
  { word: "kuusi", lemma: "kuusi", pos: "num", ipa: "/ˈkuːsi/", grammar: { kotusType: 27 }, glosses: [] },
];

/** an editor whose dictionary answers lookups with `entries`, or fails when it is an Error */
function filler(entries, lookups = []) {
  return createWordEditor({ updateVoci: async (id, voci) => voci }, () => {}, () => {}, {
    lookup: async (lang, word) => {
      lookups.push([lang, word]);
      if (entries instanceof Error) throw entries;
      return entries;
    },
  });
}

test("fillFromDictionary takes the entry with the chosen part of speech and leaves the translations", async () => {
  const lookups = [];
  const model = filler(kuusi, lookups);
  model.open({ id: "4", original: "kuusi", pos: "num", translations: [{ text: "six" }], examples: [] });
  model.original.update(" kuusi ");

  await model.fillFromDictionary();

  assert.deepEqual(lookups, [["fi", "kuusi"]]);
  assert.equal(model.pos.peek(), "num");
  assert.equal(model.ipa.peek(), "/ˈkuːsi/");
  assert.deepEqual(model.grammar.peek(), { kotusType: 27 });
  assert.deepEqual(texts(model), ["six"]);
  assert.equal(model.filling.peek(), false);
});

test("fillFromDictionary takes the first entry, and its part of speech, when none has the chosen one", async () => {
  const model = filler(kuusi);
  model.openNew();
  model.original.update("kuusi");

  await model.fillFromDictionary();

  assert.equal(model.pos.peek(), "noun");
  assert.deepEqual(model.grammar.peek(), { kotusType: 24 });
});

test("fillFromDictionary prefers the word itself over a lemma it is a form of", async () => {
  const model = filler([
    { word: "kuusi", lemma: "kuu", pos: "noun", ipa: "/ˈkuː/", grammar: { kotusType: 18 }, glosses: [] },
    ...kuusi,
  ]);
  model.openNew();
  model.original.update("kuusi");

  await model.fillFromDictionary();

  assert.equal(model.ipa.peek(), "/ˈkuːsi/");
  assert.deepEqual(model.grammar.peek(), { kotusType: 24 });
});

test("fillFromDictionary reports an unknown word or a failed lookup and changes nothing", async () => {
  const unknown = filler([]);
  unknown.open(tulla);
  await unknown.fillFromDictionary();
  assert.equal(unknown.error.peek(), "“tulla” is not in the dictionary.");
  assert.deepEqual(unknown.grammar.peek(), tulla.grammar);

  const offline = filler(new Error("offline"));
  offline.open(tulla);
  await offline.fillFromDictionary();
  assert.equal(offline.error.peek(), "offline");
  assert.equal(offline.ipa.peek(), "/ˈtulːɑˣ/");
  assert.equal(offline.filling.peek(), false);
});

test("canFill needs a dictionary and a word", () => {
  assert.equal(editor().canFill(), false); // no dictionary

  const model = filler(kuusi);
  model.openNew();
  assert.equal(model.canFill(), false);
  model.original.update("kuusi");
  assert.equal(model.canFill(), true);
});

const paistaa = { id: "5", original: "paistaa", pos: "verb", translations: [{ text: "to shine" }], examples: [] };

/** an editor for a user with AI features whose suggestions come from `suggest` */
function suggester(suggest, available = () => true) {
  return createWordEditor({ updateVoci: async (id, voci) => voci }, () => {}, () => {}, undefined, {
    available,
    suggestExample: suggest,
  });
}

test("suggestExample puts the AI's sentence into a new input to check before saving", async () => {
  const calls = [];
  const model = suggester(async (lang, id) => {
    calls.push([lang, id]);
    return { sentence: "Aurinko paistaa.", translation: "The sun is shining." };
  });
  model.open(paistaa);
  assert.equal(model.canSuggest(), true);

  await model.suggestExample();

  assert.deepEqual(calls, [["fi", "5"]]);
  assert.deepEqual(
    model.examples.peek().map((e) => e.peek()),
    ["Aurinko paistaa."],
  );
  assert.deepEqual(model.suggestion.peek(), { sentence: "Aurinko paistaa.", translation: "The sun is shining." });
  assert.equal(model.suggesting.peek(), false);

  model.open(paistaa); // the suggestion was not saved
  assert.deepEqual(model.examples.peek(), []);
  assert.equal(model.suggestion.peek(), null);
});

test("suggestExample fills an empty sentence input instead of adding one", async () => {
  const model = suggester(async () => ({ sentence: "Aurinko paistaa.", translation: "" }));
  model.open({ ...paistaa, examples: ["Pullat paistuvat."] });
  model.addExample();

  await model.suggestExample();

  assert.deepEqual(
    model.examples.peek().map((e) => e.peek()),
    ["Pullat paistuvat.", "Aurinko paistaa."],
  );
});

test("canSuggest needs AI features, a saved word and room for a sentence", () => {
  assert.equal(editor().canSuggest(), false); // no AI given

  const off = suggester(async () => ({}), () => false);
  off.open(paistaa);
  assert.equal(off.canSuggest(), false);

  const model = suggester(async () => ({}));
  model.openNew();
  assert.equal(model.canSuggest(), false); // not saved yet
  model.open({ ...paistaa, examples: Array.from({ length: MAX_EXAMPLES }, (_, i) => `s${i}`) });
  assert.equal(model.canSuggest(), false);
});

test("a failed suggestion explains itself and adds nothing", async () => {
  const limit = Object.assign(new Error("Request failed: 429"), { status: 429 });
  const model = suggester(async () => {
    throw limit;
  });
  model.open(paistaa);

  await model.suggestExample();

  assert.equal(model.error.peek(), "You have used up today's AI requests. Try again tomorrow.");
  assert.deepEqual(model.examples.peek(), []);
  assert.equal(model.suggesting.peek(), false);
});

test("a suggestion that arrives after the editor closed is dropped", async () => {
  let answer;
  const model = suggester(() => new Promise((resolve) => (answer = resolve)));
  model.open(paistaa);
  const pending = model.suggestExample();
  model.close();
  answer({ sentence: "Aurinko paistaa.", translation: "" });
  await pending;

  assert.equal(model.suggestion.peek(), null);
});

test("open fills the tag input with the word's tags, save sends them and reloads the known tags", async () => {
  const calls = [];
  let loads = 0;
  const model = createWordEditor(
    {
      updateVoci: async (id, voci) => {
        calls.push(voci);
        return { id, ...voci };
      },
      getTags: async () => {
        loads++;
        return [{ name: "food" }, { name: "work" }];
      },
    },
    () => {},
  );
  model.open({ ...danke, tags: ["work"] });
  await Promise.resolve();
  assert.deepEqual(model.tags.tags.peek(), ["work"]);
  assert.deepEqual(model.tags.known.peek(), ["food", "work"]);

  model.tags.input("fo");
  assert.deepEqual(model.tags.suggestions(), ["food"]);
  model.tags.moveActive(1);
  model.tags.add();
  await model.save();

  assert.deepEqual(calls[0].tags, ["work", "food"]);
  assert.equal(loads, 2);
});

test("a changed tag is a change; the same tags in another order are none", async () => {
  const calls = [];
  const model = editor(async (id, voci) => {
    calls.push(voci);
    return { id, ...voci };
  });
  model.open({ ...danke, tags: ["food", "work"] });
  model.tags.set(["work", "food"]);
  await model.save();
  assert.deepEqual(calls, []);

  model.open({ ...danke, tags: ["food", "work"] });
  model.tags.remove("food");
  await model.save();
  assert.deepEqual(calls.map((voci) => voci.tags), [["work"]]);
});

test("a tag still typed in the input is saved too; a new word starts without tags", async () => {
  const created = [];
  const model = createWordEditor(
    { createVoci: async (voci) => ({ id: "9", ...voci }), updateVoci: async () => {} },
    () => {},
    (word) => created.push(word),
  );
  model.openNew();
  assert.deepEqual(model.tags.tags.peek(), []);
  model.original.update("leipä");
  model.translations.peek()[0].text.update("bread");
  model.tags.input(" Food");
  await model.save();
  assert.deepEqual(created[0].tags, ["food"]);
});
