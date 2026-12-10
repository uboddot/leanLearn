import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_EXAMPLES, createWordEditor } from "../models/WordEditModel.js";

const danke = { id: "1", original: "danke", translation: "kiitos", level: 3 };

function editor(updateVoci, saved = []) {
  return createWordEditor({ updateVoci }, (updated) => saved.push(updated));
}

test("open fills the inputs with the word, close clears editing and error", () => {
  const model = editor();
  model.open(danke);
  assert.equal(model.editing.peek(), danke);
  assert.equal(model.original.peek(), "danke");
  assert.equal(model.translation.peek(), "kiitos");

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
  model.translation.update("house");
  model.addExample();
  model.examples.peek()[0].update(" Talo on iso. ");
  await model.save();

  assert.deepEqual(calls, [
    ["create", { original: "talo", translation: "house", examples: ["Talo on iso."] }],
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
  model.translation.update("house");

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
  model.translation.update("kiitos paljon ");

  await model.save();

  assert.deepEqual(calls, [["1", { original: "Danke", translation: "kiitos paljon", examples: [] }]]);
  assert.deepEqual(saved, [
    { ...danke, original: "Danke", translation: "kiitos paljon", examples: [] },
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
  model.translation.update("  ");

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
