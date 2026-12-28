import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_LINES,
  createPhraseListModel,
  isScene,
  lineCountLabel,
  phraseText,
  phraseTranslation,
  sceneTitle,
} from "../models/PhraseListModel.js";

const greeting = {
  id: "1",
  title: null,
  lines: [{ speaker: null, text: "Mitä kuuluu?", translation: "How are you?" }],
  level: 1,
  createdAt: "2026-12-01T10:00:00Z",
};
const cafe = {
  id: "2",
  title: "At the café",
  lines: [
    { speaker: "Liisa", text: "Yksi kahvi, kiitos.", translation: "One coffee, please." },
    { speaker: "Myyjä", text: "Kaksi euroa.", translation: "Two euros." },
  ],
  level: 2,
  createdAt: "2026-12-02T10:00:00Z",
};

const failing = async () => {
  throw new Error("offline");
};

/** the values in the line inputs */
const inputs = (draft) =>
  draft.lines.peek().map((l) => [l.speaker.peek(), l.text.peek(), l.translation.peek()]);

/** types into one line of the draft */
function fill(line, speaker, text, translation) {
  line.speaker.update(speaker);
  line.text.update(text);
  line.translation.update(translation);
}

test("load fills the phrases, a failure sets error", async () => {
  const model = createPhraseListModel({ getPhrases: async () => [cafe, greeting] });
  await model.load();
  assert.deepEqual(model.phrases.peek(), [cafe, greeting]);
  assert.equal(model.error.peek(), null);
  assert.equal(model.countLabel(), "2 phrases");
  assert.equal(model.emptyMessage(), null);

  const offline = createPhraseListModel({ getPhrases: failing });
  await offline.load();
  assert.deepEqual(offline.phrases.peek(), []);
  assert.equal(offline.error.peek(), "offline");
  assert.match(offline.emptyMessage(), /No phrases yet/);
});

test("isScene is true for phrases whose lines have speakers", () => {
  assert.equal(isScene(cafe), true);
  assert.equal(isScene(greeting), false);
  assert.equal(isScene({ lines: [] }), false);
});

test("the list shows scenes by title and line count, phrases by text and translation", () => {
  assert.equal(sceneTitle(cafe), "At the café");
  assert.equal(sceneTitle({ ...cafe, title: null }), "Untitled scene");
  assert.equal(lineCountLabel(cafe), "2 lines");
  assert.equal(lineCountLabel(greeting), "1 line");
  assert.equal(phraseText(greeting), "Mitä kuuluu?");
  assert.equal(phraseTranslation(greeting), "How are you?");
});

test("remove drops the phrase, a failure keeps it and sets error", async () => {
  let deleted;
  const model = createPhraseListModel({
    getPhrases: async () => [cafe, greeting],
    deletePhrase: async (id) => {
      deleted = id;
    },
  });
  await model.load();
  await model.remove("2");
  assert.equal(deleted, "2");
  assert.deepEqual(model.phrases.peek(), [greeting]);

  const offline = createPhraseListModel({ getPhrases: async () => [greeting], deletePhrase: failing });
  await offline.load();
  await offline.remove("1");
  assert.equal(offline.error.peek(), "offline");
  assert.deepEqual(offline.phrases.peek(), [greeting]);
});

test("clear empties the list and closes the draft", async () => {
  const model = createPhraseListModel({ getPhrases: async () => [greeting] });
  await model.load();
  model.error.update("old error");
  model.openScene();
  model.clear();
  assert.deepEqual(model.phrases.peek(), []);
  assert.equal(model.error.peek(), null);
  assert.equal(model.draft.editing.peek(), null);
});

test("Add phrase starts with one line and no speakers", () => {
  const { draft, openPhrase } = createPhraseListModel({});
  openPhrase();
  assert.equal(draft.isNew(), true);
  assert.equal(draft.isScene(), false);
  assert.equal(draft.heading(), "Add phrase");
  assert.deepEqual(inputs(draft), [["", "", ""]]);
  assert.equal(draft.canSave(), false);
});

test("Add scene starts with a title and two lines with speakers", () => {
  const { draft, openScene } = createPhraseListModel({});
  openScene();
  assert.equal(draft.isNew(), true);
  assert.equal(draft.isScene(), true);
  assert.equal(draft.heading(), "Add scene");
  assert.equal(draft.title.peek(), "");
  assert.deepEqual(inputs(draft), [
    ["", "", ""],
    ["", "", ""],
  ]);
});

test("saving a new phrase sends one trimmed line without speaker and prepends the result", async () => {
  const sent = [];
  const model = createPhraseListModel({
    getPhrases: async () => [cafe],
    createPhrase: async (phrase) => {
      sent.push(phrase);
      return { id: "9", ...phrase, level: 1 };
    },
  });
  await model.load();
  model.openPhrase();
  fill(model.draft.lines.peek()[0], "ignored", "  Kiitos ", " Thanks ");
  assert.equal(model.draft.canSave(), true);

  await model.draft.save();

  assert.deepEqual(sent, [{ title: null, lines: [{ speaker: null, text: "Kiitos", translation: "Thanks" }], tags: [] }]);
  assert.deepEqual(
    model.phrases.peek().map((p) => p.id),
    ["9", "2"],
  );
  assert.equal(model.draft.editing.peek(), null);
});

test("a scene needs a title and a speaker on every line", async () => {
  const sent = [];
  const { draft, openScene } = createPhraseListModel({
    createPhrase: async (phrase) => {
      sent.push(phrase);
      return { id: "9", ...phrase };
    },
  });
  openScene();
  const [first, second] = draft.lines.peek();
  fill(first, "Liisa", "Hei!", "Hi!");
  fill(second, "", "Moi!", "Hey!");
  assert.equal(draft.canSave(), false, "no title");
  draft.title.update(" Greetings ");
  assert.equal(draft.canSave(), false, "a line without speaker");
  second.speaker.update(" Matti ");
  assert.equal(draft.canSave(), true);

  await draft.save();

  assert.deepEqual(sent, [
    {
      title: "Greetings",
      lines: [
        { speaker: "Liisa", text: "Hei!", translation: "Hi!" },
        { speaker: "Matti", text: "Moi!", translation: "Hey!" },
      ],
      tags: [],
    },
  ]);
});

test("blank lines are dropped, a half filled line blocks saving", async () => {
  const sent = [];
  const { draft, openScene } = createPhraseListModel({
    createPhrase: async (phrase) => {
      sent.push(phrase);
      return { id: "9", ...phrase };
    },
  });
  openScene();
  draft.title.update("Short");
  const [first, second] = draft.lines.peek();
  fill(first, "Liisa", "Hei!", "Hi!");
  second.text.update("Moi!");
  assert.equal(draft.canSave(), false);
  second.text.update("  ");
  assert.equal(draft.canSave(), true);

  await draft.save();

  assert.equal(sent[0].lines.length, 1);
});

test("addLine adds an empty line, in a scene with the speaker of the line before the last", () => {
  const { draft, openScene, openPhrase } = createPhraseListModel({});
  openScene();
  const [first, second] = draft.lines.peek();
  first.speaker.update("Liisa");
  second.speaker.update("Matti");
  draft.addLine();
  draft.addLine();
  assert.deepEqual(
    draft.lines.peek().map((l) => l.speaker.peek()),
    ["Liisa", "Matti", "Liisa", "Matti"],
  );

  openPhrase();
  draft.addLine();
  assert.deepEqual(inputs(draft), [
    ["", "", ""],
    ["", "", ""],
  ]);
});

test("addLine stops at the maximum the backend accepts, removeLine keeps the last line", () => {
  const { draft, openPhrase } = createPhraseListModel({});
  openPhrase();
  for (let i = 0; i < MAX_LINES + 5; i++) draft.addLine();
  assert.equal(draft.lines.peek().length, MAX_LINES);
  assert.equal(draft.canAddLine(), false);

  openPhrase();
  const [only] = draft.lines.peek();
  assert.equal(draft.canRemoveLine(), false);
  draft.removeLine(only);
  assert.equal(draft.lines.peek().length, 1);
  draft.addLine();
  draft.removeLine(only);
  assert.equal(draft.lines.peek().length, 1);
  assert.notEqual(draft.lines.peek()[0], only);
});

test("moveLine swaps with the neighbour and save sends the new order", async () => {
  const sent = [];
  const model = createPhraseListModel({
    getPhrases: async () => [cafe],
    updatePhrase: async (id, phrase) => {
      sent.push([id, phrase]);
      return { ...cafe, ...phrase };
    },
  });
  await model.load();
  model.edit(cafe);
  const { draft } = model;
  const [first, second] = draft.lines.peek();
  assert.equal(draft.canMoveLine(first, -1), false);
  assert.equal(draft.canMoveLine(second, 1), false);
  draft.moveLine(first, -1);
  assert.equal(draft.lines.peek()[0], first);
  draft.moveLine(second, -1);
  assert.deepEqual(draft.lines.peek(), [second, first]);

  await draft.save();

  assert.equal(sent[0][0], "2");
  assert.deepEqual(
    sent[0][1].lines.map((l) => l.speaker),
    ["Myyjä", "Liisa"],
  );
  assert.deepEqual(
    model.phrases.peek()[0].lines.map((l) => l.speaker),
    ["Myyjä", "Liisa"],
  );
});

test("edit opens a saved phrase or scene with its kind", () => {
  const { draft, edit } = createPhraseListModel({});
  edit(cafe);
  assert.equal(draft.isNew(), false);
  assert.equal(draft.isScene(), true);
  assert.equal(draft.heading(), "Edit scene");
  assert.equal(draft.title.peek(), "At the café");
  assert.deepEqual(inputs(draft)[1], ["Myyjä", "Kaksi euroa.", "Two euros."]);

  edit(greeting);
  assert.equal(draft.isScene(), false);
  assert.equal(draft.heading(), "Edit phrase");
  assert.deepEqual(inputs(draft), [["", "Mitä kuuluu?", "How are you?"]]);
});

test("saving an unchanged phrase closes without a request", async () => {
  let calls = 0;
  const { draft, edit } = createPhraseListModel({ updatePhrase: async () => calls++ });
  edit(cafe);
  await draft.save();
  edit(greeting);
  await draft.save();
  assert.equal(calls, 0);
  assert.equal(draft.editing.peek(), null);
});

test("a plain phrase keeps the title it has", async () => {
  const sent = [];
  const titled = { ...greeting, title: "Small talk" };
  const { draft, edit } = createPhraseListModel({
    updatePhrase: async (id, phrase) => {
      sent.push(phrase);
      return { ...titled, ...phrase };
    },
  });
  edit(titled);
  draft.lines.peek()[0].translation.update("How is it going?");
  await draft.save();
  assert.equal(sent[0].title, "Small talk");
});

test("a failed save keeps the draft open with the error", async () => {
  const { draft, openPhrase, phrases } = createPhraseListModel({ createPhrase: failing });
  openPhrase();
  fill(draft.lines.peek()[0], "", "Kiitos", "Thanks");
  await draft.save();
  assert.equal(draft.error.peek(), "offline");
  assert.equal(draft.isNew(), true);
  assert.equal(draft.busy.peek(), false);
  assert.deepEqual(phrases.peek(), []);

  draft.close();
  assert.equal(draft.error.peek(), null);
});

const taggedPhrases = [
  { ...greeting, tags: ["greetings"] },
  { ...cafe, tags: ["food", "greetings"] },
  { id: "3", title: null, lines: [{ speaker: null, text: "Hei!", translation: "Hi!" }], level: 1 },
];

test("filterTags are the phrases' tags; a phrase is shown when it has all selected ones", async () => {
  const model = createPhraseListModel({ getPhrases: async () => taggedPhrases });
  await model.load();
  assert.deepEqual(model.filterTags(), ["food", "greetings"]);
  assert.deepEqual(model.shown().map((p) => p.id), ["1", "2", "3"]);

  model.toggleTag("greetings");
  assert.deepEqual(model.shown().map((p) => p.id), ["1", "2"]);
  model.toggleTag("food");
  assert.deepEqual(model.shown().map((p) => p.id), ["2"]);
  assert.equal(model.isTagSelected("food"), true);

  model.toggleTag("greetings");
  model.toggleTag("food");
  assert.deepEqual(model.shown().map((p) => p.id), ["1", "2", "3"]);
});

test("the empty message says when no phrase has the chosen tags; clear resets the filter", async () => {
  const model = createPhraseListModel({ getPhrases: async () => taggedPhrases });
  await model.load();
  model.toggleTag("gone");
  assert.equal(model.emptyMessage(), "No phrases have all the chosen tags.");
  assert.deepEqual(model.filterTags(), ["food", "gone", "greetings"]);

  model.clear();
  assert.deepEqual(model.selectedTags.peek(), []);
});

test("the phrase editor sends its tags, an unchanged tag set saves nothing, known tags reload", async () => {
  const sent = [];
  let loads = 0;
  const model = createPhraseListModel({
    getPhrases: async () => taggedPhrases,
    getTags: async () => {
      loads++;
      return [{ name: "food" }];
    },
    updatePhrase: async (id, phrase) => {
      sent.push(phrase);
      return { ...taggedPhrases.find((p) => p.id === id), ...phrase };
    },
  });
  await model.load();

  model.edit(taggedPhrases[1]);
  await Promise.resolve();
  assert.deepEqual(model.draft.tags.tags.peek(), ["food", "greetings"]);
  model.draft.tags.set(["greetings", "food"]);
  await model.draft.save();
  assert.deepEqual(sent, []); // the same tags in another order

  model.edit(taggedPhrases[1]);
  model.draft.tags.remove("greetings");
  model.draft.tags.input("Café,");
  await model.draft.save();
  assert.deepEqual(sent[0].tags, ["food", "café"]);
  assert.deepEqual(model.phrases.peek().find((p) => p.id === "2").tags, ["food", "café"]);
  assert.equal(loads, 2);
});
