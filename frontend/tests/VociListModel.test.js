import { test } from "node:test";
import assert from "node:assert/strict";
import { createVociListModel } from "../models/VociListModel.js";

const words = [{ id: "1", original: "danke", translation: "kiitos" }];

const failing = async () => {
  throw new Error("offline");
};

test("load fills vocis", async () => {
  const model = createVociListModel({ getVocis: async () => words });
  await model.load();
  assert.deepEqual(model.vocis.peek(), words);
  assert.equal(model.error.peek(), null);
});

test("clear empties vocis, error and the inputs", async () => {
  const model = createVociListModel({ getVocis: async () => words });
  await model.load();
  model.error.update("old error");
  model.original.update("danke");
  model.translation.update("kiitos");
  model.clear();
  assert.deepEqual(model.vocis.peek(), []);
  assert.equal(model.error.peek(), null);
  assert.equal(model.original.peek(), "");
  assert.equal(model.translation.peek(), "");
});

test("load sets error when the service fails", async () => {
  const model = createVociListModel({ getVocis: failing });
  await model.load();
  assert.deepEqual(model.vocis.peek(), []);
  assert.equal(model.error.peek(), "offline");
});

test("add appends the created word and clears the inputs", async () => {
  let sent;
  const model = createVociListModel({
    createVoci: async (voci) => {
      sent = voci;
      return { id: "2", ...voci };
    },
  });
  model.original.update(" bitte ");
  model.translation.update("ole hyvä");

  await model.add();

  assert.deepEqual(sent, { original: "bitte", translation: "ole hyvä" });
  assert.deepEqual(model.vocis.peek(), [{ id: "2", original: "bitte", translation: "ole hyvä" }]);
  assert.equal(model.original.peek(), "");
  assert.equal(model.translation.peek(), "");
  assert.equal(model.error.peek(), null);
});

test("add does nothing when an input is blank", async () => {
  let called = false;
  const model = createVociListModel({
    createVoci: async () => {
      called = true;
    },
  });
  model.original.update("bitte");
  model.translation.update("   ");

  assert.equal(model.canAdd(), false);
  await model.add();

  assert.equal(called, false);
  assert.deepEqual(model.vocis.peek(), []);
});

test("add sets error on failure and keeps the inputs", async () => {
  const model = createVociListModel({ createVoci: failing });
  model.original.update("bitte");
  model.translation.update("ole hyvä");

  await model.add();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.original.peek(), "bitte");
  assert.equal(model.translation.peek(), "ole hyvä");
  assert.deepEqual(model.vocis.peek(), []);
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

test("addWord appends the created word and keeps the inputs", async () => {
  const model = createVociListModel({ createVoci: async (voci) => ({ id: "2", ...voci }) });
  model.original.update("typing");

  const created = await model.addWord({ original: "talo", translation: "house" });

  assert.deepEqual(created, { id: "2", original: "talo", translation: "house" });
  assert.deepEqual(model.vocis.peek(), [created]);
  assert.equal(model.original.peek(), "typing");
});

test("addWord throws when the service fails", async () => {
  const model = createVociListModel({ createVoci: failing });

  await assert.rejects(model.addWord({ original: "talo", translation: "house" }), /offline/);
  assert.deepEqual(model.vocis.peek(), []);
});

test("contains matches word and translation", async () => {
  const model = createVociListModel({ getVocis: async () => words });
  await model.load();

  assert.equal(model.contains("danke", "kiitos"), true);
  assert.equal(model.contains("danke", "bitte"), false);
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
  const voci = { id: "1", original: "kuusi", translation: "spruce" };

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
  await model.showForms({ id: "1", original: "talo", translation: "house" });

  model.clear();

  assert.equal(model.shownForms(), null);
});

test("edit replaces the saved word in the list", async () => {
  const list = [
    { id: "1", original: "danke", translation: "kiitos", level: 2 },
    { id: "2", original: "Haus", translation: "talo", level: 1 },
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
    { id: "1", original: "Danke", translation: "kiitos", level: 2, examples: [] },
    list[1],
  ]);
  assert.equal(model.contains("Danke", "kiitos"), true);
});

test("clear closes the editor", () => {
  const model = createVociListModel({});
  model.edit.open({ id: "1", original: "talo", translation: "house" });

  model.clear();

  assert.equal(model.edit.editing.peek(), null);
});
