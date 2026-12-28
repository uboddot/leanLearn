import { test } from "node:test";
import assert from "node:assert/strict";
import { State } from "../laf/index.js";
import { createHomeModel } from "../models/HomeModel.js";

const word = (id, level) => ({ id, original: `w${id}`, translations: [{ text: `t${id}` }], level, examples: [] });

/** A home model with stubbed collaborators; `log` records what it asked them to do. */
function home({ vocis = [], aiFeatures = true, addWord } = {}) {
  const log = [];
  const list = new State(vocis);
  const vociList = {
    vocis: list,
    addWord:
      addWord ??
      (async (voci) => {
        log.push(["addWord", voci]);
        const created = { id: "new", level: 1, examples: [], ...voci };
        list.update([...list.peek(), created]);
        return created;
      }),
  };
  const practice = { request: (level) => log.push(["request", level]) };
  const sentences = {
    available: () => aiFeatures,
    start: async () => log.push(["sentences"]),
  };
  const navigate = (page) => log.push(["navigate", page]);
  return { model: createHomeModel({ vociList, practice, sentences, navigate }), log, list };
}

test("counts the words per level", () => {
  const { model } = home({ vocis: [word(1, 1), word(2, 1), word(3, 2), word(4, 4)] });
  assert.equal(model.total(), 4);
  assert.equal(model.countAt(1), 2);
  assert.equal(model.countAt(2), 1);
  assert.equal(model.countAt(3), 0);
  assert.equal(model.countAt(4), 1);
});

test("the greeting names the saved and the unknown words", () => {
  const { model } = home({ vocis: [word(1, 1), word(2, 1), word(3, 3)] });
  assert.equal(model.greeting(), "Hei! You have 3 words saved, 2 of them still unknown.");
});

test("the greeting handles one word, no unknown words and an empty list", () => {
  assert.equal(home({ vocis: [word(1, 2)] }).model.greeting(), "Hei! You have 1 word saved, none of them still unknown.");
  assert.equal(home().model.greeting(), "Hei! Your word list is still empty. Look up a word to start it.");
});

test("the counts follow the word list", () => {
  const { model, list } = home({ vocis: [word(1, 1)] });
  list.update([word(1, 2), word(2, 2)]);
  assert.equal(model.countAt(1), 0);
  assert.equal(model.countAt(2), 2);
});

test("add saves the trimmed word, clears the form and confirms", async () => {
  const { model, log } = home();
  model.original.update(" kirja ");
  model.translation.update(" book ");
  assert.equal(model.canAdd(), true);

  await model.add();

  assert.deepEqual(log, [["addWord", { original: "kirja", translations: [{ text: "book" }] }]]);
  assert.equal(model.original.peek(), "");
  assert.equal(model.translation.peek(), "");
  assert.equal(model.added.peek(), "kirja");
  assert.equal(model.total(), 1);
});

test("add needs both fields", async () => {
  const { model, log } = home();
  model.original.update("kirja");
  model.translation.update("  ");
  assert.equal(model.canAdd(), false);
  await model.add();
  assert.deepEqual(log, []);
});

test("add keeps the input and shows the error when saving fails", async () => {
  const { model } = home({
    addWord: async () => {
      throw new Error("offline");
    },
  });
  model.original.update("kirja");
  model.translation.update("book");

  await model.add();

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.original.peek(), "kirja");
  assert.equal(model.added.peek(), null);
  assert.equal(model.busy.peek(), false);
});

test("practiceLevel asks practice to start the level and opens the practice page", () => {
  const { model, log } = home({ vocis: [word(1, 2)] });
  model.practiceLevel(2);
  assert.deepEqual(log, [
    ["request", 2],
    ["navigate", "practice"],
  ]);
});

test("a level without words cannot be practiced", () => {
  const { model, log } = home({ vocis: [word(1, 2)] });
  assert.equal(model.canPractice(1), false);
  model.practiceLevel(1);
  assert.deepEqual(log, []);
});

test("practiceSentences opens the practice page with sentences for AI users only", () => {
  const ai = home({ aiFeatures: true });
  assert.equal(ai.model.sentencesAvailable(), true);
  ai.model.practiceSentences();
  assert.deepEqual(ai.log, [["navigate", "practice"], ["sentences"]]);

  const plain = home({ aiFeatures: false });
  assert.equal(plain.model.sentencesAvailable(), false);
  plain.model.practiceSentences();
  assert.deepEqual(plain.log, []);
});

test("clear empties the form and the messages", async () => {
  const { model } = home();
  model.original.update("kirja");
  model.translation.update("book");
  await model.add();
  model.original.update("talo");

  model.clear();

  assert.equal(model.original.peek(), "");
  assert.equal(model.added.peek(), null);
  assert.equal(model.error.peek(), null);
});
