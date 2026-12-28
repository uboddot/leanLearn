import { test } from "node:test";
import assert from "node:assert/strict";
import { createSplitModel } from "../models/SplitModel.js";

const abc = {
  id: "1",
  original: "abc",
  translations: [{ text: "d" }, { text: "e", note: "a note", labels: ["rare"] }, { text: "f" }],
};

test("open shows the translations with nothing ticked", () => {
  const model = createSplitModel(async () => {});
  model.open(abc);

  assert.equal(model.editing.peek(), abc);
  assert.deepEqual(model.translations(), [
    { text: "d", note: null, labels: "" },
    { text: "e", note: "a note", labels: "rare" },
    { text: "f", note: null, labels: "" },
  ]);
  assert.equal(model.isChosen(0), false);
  assert.equal(model.canSplit(), false);
});

test("canSplit needs at least one ticked and one left", () => {
  const model = createSplitModel(async () => {});
  model.open(abc);

  model.toggle(2);
  assert.equal(model.isChosen(2), true);
  assert.equal(model.canSplit(), true);

  model.toggle(0);
  model.toggle(1);
  assert.equal(model.canSplit(), false); // all would move

  model.toggle(0);
  assert.equal(model.isChosen(0), false);
  assert.equal(model.canSplit(), true);
});

const source = { id: "1", original: "abc", translations: [{ text: "d" }], examples: ["Abc on d."] };
const created = { id: "2", original: "abc", translations: [{ text: "e" }, { text: "f" }], examples: [] };

/** a split model whose split answers with the two senses, and whose drafts save into `saved` */
function splitter(calls = [], saved = [], addExample = async (id, sentence) => ({ id, sentence })) {
  return createSplitModel(
    async (id, positions) => {
      calls.push([id, positions]);
      return { source, created };
    },
    { addExample, onSaved: (voci) => saved.push(voci) },
  );
}

test("next splits with the ticked positions in order and goes on to the example sentences", async () => {
  const calls = [];
  const model = splitter(calls);
  model.open(abc);
  model.toggle(2);
  model.toggle(1);

  await model.next();

  assert.deepEqual(calls, [["1", [1, 2]]]);
  assert.equal(model.isChoosing(), false);
  const [kept, moved] = model.drafts.peek();
  assert.equal(kept.voci, source);
  assert.equal(kept.meaning, "d");
  assert.equal(kept.existing, "Abc on d.");
  assert.equal(moved.meaning, "e");
  assert.equal(moved.existing, null);
  assert.equal(model.busy.peek(), false);
});

test("saveExamples adds the typed sentences to their senses and closes", async () => {
  const added = [];
  const saved = [];
  const model = splitter([], saved, async (id, sentence) => {
    added.push([id, sentence]);
    return { id };
  });
  model.open(abc);
  model.toggle(2);
  await model.next();
  assert.equal(model.canSaveExamples(), false); // nothing typed

  model.drafts.peek()[1].sentence.update(" Abc on f. ");
  assert.equal(model.canSaveExamples(), true);
  await model.saveExamples();

  assert.deepEqual(added, [["2", "Abc on f."]]); // the empty one is skipped
  assert.deepEqual(saved, [{ id: "2" }]);
  assert.equal(model.editing.peek(), null);
  assert.equal(model.isChoosing(), true);
});

test("a failed sentence keeps the dialog open with its error", async () => {
  const model = splitter([], [], async () => {
    throw new Error("offline");
  });
  model.open(abc);
  model.toggle(0);
  await model.next();
  model.drafts.peek()[0].sentence.update("Abc on e.");

  await model.saveExamples();

  assert.equal(model.editing.peek(), abc);
  assert.equal(model.drafts.peek()[0].error.peek(), "offline");
  assert.equal(model.busy.peek(), false);
});

test("without example drafts next splits and closes", async () => {
  const model = createSplitModel(async () => ({ source, created }));
  model.open(abc);
  model.toggle(1);
  await model.next();
  assert.equal(model.editing.peek(), null);
});

test("next does nothing while it cannot split", async () => {
  const calls = [];
  const model = splitter(calls);
  model.open(abc);

  await model.next();

  assert.deepEqual(calls, []);
  assert.equal(model.editing.peek(), abc);
  assert.equal(model.isChoosing(), true);
});

test("a failed split keeps the dialog open with the error; open clears it and the ticks", async () => {
  const model = createSplitModel(async () => {
    throw new Error("offline");
  });
  model.open(abc);
  model.toggle(1);

  await model.next();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.editing.peek(), abc);
  assert.equal(model.isChoosing(), true);
  assert.equal(model.busy.peek(), false);

  model.open(abc);
  assert.equal(model.error.peek(), null);
  assert.equal(model.isChosen(1), false);
});

test("close forgets the word", () => {
  const model = createSplitModel(async () => {});
  model.open(abc);
  model.close();
  assert.equal(model.editing.peek(), null);
  assert.deepEqual(model.translations(), []);
});
