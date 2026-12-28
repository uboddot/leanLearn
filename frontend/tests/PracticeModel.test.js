import { test } from "node:test";
import assert from "node:assert/strict";
import { createPracticeModel, highlight } from "../models/PracticeModel.js";

const words = [
  { id: "1", original: "danke", translations: [{ text: "kiitos" }], level: 1 },
  { id: "2", original: "Haus", translations: [{ text: "talo" }], level: 1 },
  { id: "3", original: "gut", translations: [{ text: "hyvä" }], level: 3 },
];

const keepOrder = (items) => [...items];

const failing = async () => {
  throw new Error("offline");
};

/** A service whose practiceVoci applies the level rules like the backend. */
function fakeService(calls = []) {
  return {
    getVocis: async () => words,
    practiceVoci: async (id, result) => {
      calls.push([id, result]);
      const word = words.find((w) => w.id === id);
      const level = { KNOWN: Math.min(word.level + 1, 4), STAY: word.level, RESET: 1 }[result];
      return { ...word, level };
    },
  };
}

async function loaded(service = fakeService()) {
  const model = createPracticeModel(service, {}, keepOrder);
  await model.load();
  return model;
}

test("load counts the words per level", async () => {
  const model = await loaded();
  assert.equal(model.phase(), "choose");
  assert.equal(model.countAt(1), 2);
  assert.equal(model.countAt(2), 0);
  assert.equal(model.countAt(3), 1);
});

test("load sets error when the service fails", async () => {
  const model = createPracticeModel({ getVocis: failing });
  await model.load();
  assert.equal(model.error.peek(), "offline");
});

test("start practices only the words of the chosen level, shuffled", async () => {
  let shuffled;
  const model = createPracticeModel(fakeService(), {}, (items) => {
    shuffled = items;
    return [...items].reverse();
  });
  await model.load();

  model.start(1);

  assert.deepEqual(shuffled.map((w) => w.id), ["1", "2"]);
  assert.equal(model.phase(), "practice");
  assert.equal(model.current().id, "2");
  assert.deepEqual(model.tally(), { todo: 2, redo: 0, done: 0, total: 2 });
  assert.equal(model.revealed.peek(), false);
});

test("start ignores a level without words", async () => {
  const model = await loaded();
  model.start(2);
  assert.equal(model.phase(), "choose");
});

test("answer does nothing before the translation is revealed", async () => {
  const calls = [];
  const model = await loaded(fakeService(calls));
  model.start(1);

  await model.answer("KNOWN");

  assert.deepEqual(calls, []);
  assert.equal(model.current().id, "1");
});

test("answer sends the result, updates the level and moves on", async () => {
  const calls = [];
  const model = await loaded(fakeService(calls));
  model.start(1);
  model.reveal();

  await model.answer("KNOWN");

  assert.deepEqual(calls, [["1", "KNOWN"]]);
  assert.equal(model.countAt(1), 1);
  assert.equal(model.countAt(2), 1);
  assert.equal(model.current().id, "2");
  assert.equal(model.revealed.peek(), false);
  assert.equal(model.busy.peek(), false);
});

test("after the last word the summary counts the answers", async () => {
  const model = await loaded();
  model.start(1);
  model.reveal();
  await model.answer("STAY");
  model.reveal();
  await model.answer("KNOWN");

  assert.equal(model.phase(), "done");
  assert.deepEqual(model.results.peek(), { KNOWN: 1, STAY: 1, RESET: 0, REDO: 0, DONE: 0 });
});

test("answer keeps the word and sets error on failure", async () => {
  const model = createPracticeModel({ getVocis: async () => words, practiceVoci: failing }, {}, keepOrder);
  await model.load();
  model.start(1);
  model.reveal();

  await model.answer("KNOWN");

  assert.equal(model.error.peek(), "offline");
  assert.equal(model.current().id, "1");
  assert.equal(model.revealed.peek(), true);
  assert.equal(model.busy.peek(), false);
});

test("a new session starts with fresh results", async () => {
  const model = await loaded();
  model.start(3);
  model.reveal();
  await model.answer("KNOWN");
  model.back();

  model.start(1);

  assert.deepEqual(model.results.peek(), { KNOWN: 0, STAY: 0, RESET: 0, REDO: 0, DONE: 0 });
});

/** a session of the level 1 words "1" and "2" whose shuffles are recorded and reverse the cards */
async function recording(calls = []) {
  const shuffles = [];
  const model = createPracticeModel(fakeService(calls), {}, (items) => {
    shuffles.push(items.map((w) => w.id));
    return [...items].reverse();
  });
  await model.load();
  model.start(1); // reversed: 2, 1
  shuffles.length = 0;
  return { model, shuffles };
}

/** reveals the current card and answers it */
async function answerCard(model, result) {
  model.reveal();
  await model.answer(result);
}

test("redo puts the card at the end of the queue without telling the server", async () => {
  const calls = [];
  const model = await loaded(fakeService(calls));
  model.start(1); // 1, 2

  await answerCard(model, "REDO");

  assert.deepEqual(calls, []);
  assert.equal(model.current().id, "2");
  assert.deepEqual(model.tally(), { todo: 1, redo: 1, done: 0, total: 2 });
  assert.equal(model.revealed.peek(), false);
  assert.equal(model.results.peek().REDO, 1);

  await answerCard(model, "KNOWN");
  assert.equal(model.current().id, "1", "the redone card comes again");
  assert.equal(model.currentRedos(), 1);

  await answerCard(model, "STAY");
  assert.equal(model.phase(), "done");
  assert.deepEqual(calls, [["2", "KNOWN"], ["1", "STAY"]]);
});

test("redo does nothing before the reveal", async () => {
  const model = await loaded();
  model.start(1);

  await model.answer("REDO");

  assert.equal(model.current().id, "1");
  assert.equal(model.cardCount(), 2);
});

test("bump down is offered only after four redos of the same card", async () => {
  const calls = [];
  const model = await loaded(fakeService(calls));
  model.start(3); // only "3"
  assert.deepEqual(model.answers(), ["REDO", "STAY", "KNOWN"]);

  for (let i = 1; i < 4; i++) {
    await answerCard(model, "REDO");
    assert.equal(model.currentRedos(), i);
    assert.equal(model.canBumpDown(), false);
  }
  model.reveal();
  await model.answer("RESET");
  assert.deepEqual(calls, [], "no bump down before the fourth redo");
  assert.equal(model.tally().redo, 1, "one card, redone three times");

  await model.answer("REDO");
  assert.equal(model.canBumpDown(), true);
  assert.deepEqual(model.answers(), ["REDO", "RESET", "STAY", "KNOWN"]);

  await answerCard(model, "RESET");
  assert.deepEqual(calls, [["3", "RESET"]]);
  assert.equal(model.countAt(1), 3);
  assert.equal(model.phase(), "done");
  assert.deepEqual(model.results.peek(), { KNOWN: 0, STAY: 0, RESET: 1, REDO: 4, DONE: 0 });
});

test("the redos of a card count per session", async () => {
  const model = await loaded();
  model.start(3);
  await answerCard(model, "REDO");
  model.back();

  model.start(3);

  assert.equal(model.currentRedos(), 0);
});

test("the queue shuffles itself once, just before the first redone card comes again", async () => {
  const { model, shuffles } = await recording();

  await answerCard(model, "REDO"); // 2 goes to the end: 2 | 1, 2
  assert.deepEqual(shuffles, [], "not yet: the first pass is still running");

  await answerCard(model, "REDO"); // 1 goes to the end: 2, 1 | 2, 1, and 2 is next again
  assert.deepEqual(shuffles, [["2", "1"]]);
  assert.equal(model.current().id, "1", "the rest is shuffled before it is shown");

  await answerCard(model, "REDO"); // 1 again: ... | 2, 1
  await answerCard(model, "REDO"); // 2 again: ... | 1, 2
  assert.deepEqual(shuffles, [["2", "1"]], "only the first time");
});

test("a session without redos never shuffles itself", async () => {
  const { model, shuffles } = await recording();

  await answerCard(model, "KNOWN");
  await answerCard(model, "STAY");

  assert.equal(model.phase(), "done");
  assert.deepEqual(shuffles, []);
});

test("a new session shuffles itself again", async () => {
  const { model, shuffles } = await recording();
  await answerCard(model, "REDO");
  await answerCard(model, "REDO");
  model.back();
  model.start(1);
  shuffles.length = 0;

  await answerCard(model, "REDO");
  await answerCard(model, "REDO");

  assert.equal(shuffles.length, 1);
});

test("shuffleRest shuffles the cards still to come and shows the new current card unrevealed", async () => {
  const { model, shuffles } = await recording();
  model.reveal();

  model.shuffleRest();

  assert.deepEqual(shuffles, [["2", "1"]]);
  assert.equal(model.current().id, "1");
  assert.equal(model.revealed.peek(), false);
  assert.deepEqual(model.tally(), { todo: 2, redo: 0, done: 0, total: 2 });
});

test("shuffleRest keeps the cards already done and needs two cards to come", async () => {
  const { model, shuffles } = await recording();
  await answerCard(model, "KNOWN"); // 2 done, 1 is the last card
  assert.equal(model.canShuffle(), false);

  model.shuffleRest();

  assert.deepEqual(shuffles, []);
  assert.equal(model.current().id, "1");
  assert.deepEqual(model.tally(), { todo: 1, redo: 0, done: 1, total: 2 });
});

test("back returns to choosing, clear also drops the words", async () => {
  const model = await loaded();
  model.start(1);

  model.back();
  assert.equal(model.phase(), "choose");
  assert.equal(model.countAt(1), 2);

  model.clear();
  assert.equal(model.countAt(1), 0);
});

test("showForms shows the current word and hides its translation until revealed", async () => {
  const asked = [];
  const model = createPracticeModel(
    fakeService(),
    {
      forms: async (lang, word) => {
        asked.push(word);
        return [];
      },
    },
    keepOrder,
  );
  await model.load();
  model.start(1);

  await model.showForms();

  assert.deepEqual(asked, ["danke"]);
  assert.equal(model.shownForms().voci.original, "danke");
  assert.equal(model.shownForms().translation, null);
  model.reveal();
  assert.equal(model.shownForms().translation, "kiitos");

  model.closeForms();
  assert.equal(model.shownForms(), null);
});

test("showForms does nothing without a current word, clear closes the forms", async () => {
  const model = createPracticeModel(fakeService(), { forms: async () => [] }, keepOrder);
  await model.load();

  await model.showForms();
  assert.equal(model.shownForms(), null);

  model.start(1);
  await model.showForms();
  model.clear();
  assert.equal(model.shownForms(), null);
});

test("editCurrent edits the current word; the session goes on with the new text", async () => {
  const service = {
    ...fakeService(),
    updateVoci: async (id, voci) => ({ ...words.find((w) => w.id === id), ...voci }),
  };
  const model = await loaded(service);
  model.start(1);
  model.reveal();

  model.editCurrent();
  assert.equal(model.edit.editing.peek().id, "1");
  model.edit.translations.peek()[0].text.update("kiitos paljon");
  await model.edit.save();

  assert.equal(model.edit.editing.peek(), null);
  assert.equal(model.currentTranslation(), "kiitos paljon");
  assert.equal(model.current().level, 1);
  assert.deepEqual(model.words.peek().find((w) => w.id === "1").translations, [
    { text: "kiitos paljon", note: null, labels: [] },
  ]);
  assert.equal(model.revealed.peek(), true);
  assert.equal(model.countAt(1), 2);
});

test("editCurrent does nothing without a current word, clear closes the editor", async () => {
  const model = await loaded();

  model.editCurrent();
  assert.equal(model.edit.editing.peek(), null);

  model.start(1);
  model.editCurrent();
  model.clear();
  assert.equal(model.edit.editing.peek(), null);
});

test("currentExamples follows the current word, also after an edit", async () => {
  const service = {
    ...fakeService(),
    updateVoci: async (id, voci) => ({ ...words.find((w) => w.id === id), ...voci }),
  };
  const model = await loaded(service);
  assert.deepEqual(model.currentExamples(), []);

  model.start(1);
  assert.deepEqual(model.currentExamples(), []); // the test words have no examples field

  model.editCurrent();
  model.edit.addExample();
  model.edit.examples.peek()[0].update("Danke schön!");
  await model.edit.save();

  assert.deepEqual(model.currentExamples(), ["Danke schön!"]);
});

const plain = (text) => ({ text, bold: false });
const bold = (text) => ({ text, bold: true });

test("highlight marks the word, case-insensitively and every time", () => {
  assert.deepEqual(highlight("Danke, danke!", "danke"), [bold("Danke"), plain(", "), bold("danke"), plain("!")]);
});

test("highlight marks the whole inflected word", () => {
  assert.deepEqual(highlight("Asun talossa.", "talo"), [plain("Asun "), bold("talossa"), plain(".")]);
  assert.deepEqual(highlight("Äiti on kotona.", "äiti"), [bold("Äiti"), plain(" on kotona.")]);
});

test("highlight marks a phrase and treats special characters literally", () => {
  assert.deepEqual(highlight("Ole hyvä!", "ole hyvä"), [bold("Ole hyvä"), plain("!")]);
  assert.deepEqual(highlight("Was ist (a+b)?", "(a+b)"), [plain("Was ist "), bold("(a+b)"), plain("?")]);
});

test("highlight leaves a sentence without the word plain", () => {
  assert.deepEqual(highlight("Kädet ovat kylmät.", "käsi"), [plain("Kädet ovat kylmät.")]);
  assert.deepEqual(highlight("Hallo.", " "), [plain("Hallo.")]);
});

const sentenceWords = [
  { id: "1", original: "talo", translations: [{ text: "house" }], level: 1, examples: ["Talo on iso.", "Asun talossa."] },
  { id: "2", original: "vesi", translations: [{ text: "water" }], level: 1, examples: [] },
];

async function sentenceModel(random) {
  const service = {
    getVocis: async () => sentenceWords,
    practiceVoci: async (id) => sentenceWords.find((w) => w.id === id),
  };
  const model = createPracticeModel(service, {}, keepOrder, random);
  await model.load();
  model.start(1);
  return model;
}

test("the card shows the word until the sentence prompt is chosen", async () => {
  const model = await sentenceModel(() => 0);
  assert.equal(model.prompt.peek(), "word");
  assert.equal(model.cardSentence(), null);
  assert.equal(model.noSentence(), false);

  model.setPrompt("sentence");

  assert.deepEqual(model.cardSentence(), [bold("Talo"), plain(" on iso.")]);
});

test("the card shows the picked sentence and keeps it", async () => {
  const model = await sentenceModel(() => 0.9);
  model.setPrompt("sentence");

  assert.deepEqual(model.cardSentence(), [plain("Asun "), bold("talossa"), plain(".")]);
  assert.deepEqual(model.cardSentence(), [plain("Asun "), bold("talossa"), plain(".")]); // stays put
});

test("a word without sentences falls back to the word in sentence mode", async () => {
  const model = await sentenceModel(() => 0);
  model.setPrompt("sentence");
  model.reveal();
  await model.answer("STAY");

  assert.equal(model.current().id, "2");
  assert.equal(model.cardSentence(), null);
  assert.equal(model.noSentence(), true);
});

test("the prompt stays for the next session, clear resets it", async () => {
  const model = await sentenceModel(() => 0);
  model.setPrompt("sentence");
  model.back();
  model.start(1);
  assert.equal(model.prompt.peek(), "sentence");

  model.clear();
  assert.equal(model.prompt.peek(), "word");
});

test("levelLabel names the running level and is empty while choosing", async () => {
  const model = await loaded();
  assert.equal(model.levelLabel(), "");
  model.start(3);
  assert.equal(model.levelLabel(), "Level 3 · Familiar");
});

test("tally counts the cards to do, to redo and done, which add up to the session", async () => {
  const model = await loaded();
  model.start(1); // 1, 2
  assert.deepEqual(model.tally(), { todo: 2, redo: 0, done: 0, total: 2 });

  model.reveal();
  await model.answer("REDO"); // 1 comes again
  assert.deepEqual(model.tally(), { todo: 1, redo: 1, done: 0, total: 2 });
  assert.equal(model.cardCount(), 2, "a redone card counts once");

  model.reveal();
  await model.answer("KNOWN"); // 2 done, 1 is the current card again
  assert.deepEqual(model.tally(), { todo: 0, redo: 1, done: 1, total: 2 });

  model.reveal();
  await model.answer("STAY");
  assert.equal(model.phase(), "done");
  assert.deepEqual(model.tally(), { todo: 0, redo: 0, done: 2, total: 2 });
});

test("a requested level starts once the words are loaded", async () => {
  const model = createPracticeModel(fakeService(), {}, keepOrder);
  model.request(1);
  assert.equal(model.phase(), "choose");

  await model.load();

  assert.equal(model.phase(), "practice");
  assert.equal(model.level.peek(), 1);
  assert.equal(model.current().id, "1");
});

test("a request is used only once", async () => {
  const model = createPracticeModel(fakeService(), {}, keepOrder);
  model.request(1);
  await model.load();
  model.back();

  await model.load();

  assert.equal(model.phase(), "choose");
});

test("a requested level without words stays on the level choice", async () => {
  const model = createPracticeModel(fakeService(), {}, keepOrder);
  model.request(2);
  await model.load();
  assert.equal(model.phase(), "choose");
});

test("a request survives a failed load, clear drops it", async () => {
  let fail = true;
  const service = { ...fakeService(), getVocis: async () => (fail ? failing() : words) };
  const model = createPracticeModel(service, {}, keepOrder);
  model.request(1);
  await model.load();
  assert.equal(model.phase(), "choose");

  fail = false;
  await model.load();
  assert.equal(model.phase(), "practice", "started by the next successful load");

  model.request(1);
  model.clear();
  await model.load();
  assert.equal(model.phase(), "choose");
});

const kuusi = {
  id: "9",
  original: "kuusi",
  pos: "noun",
  translations: [{ text: "spruce" }, { text: "fir" }, { text: "Christmas tree" }],
  level: 2,
};

test("a revealed card shows the main translation, the others on request until the next card", async () => {
  const two = [kuusi, { ...words[0], level: 2 }];
  const model = createPracticeModel(
    { getVocis: async () => two, practiceVoci: async (id) => two.find((w) => w.id === id) },
    undefined,
    keepOrder,
  );
  await model.load();
  model.start(2);
  model.reveal();

  assert.equal(model.currentTranslation(), "spruce");
  assert.deepEqual(model.currentOtherTranslations().map((t) => t.text), ["fir", "Christmas tree"]);
  assert.equal(model.hasMoreTranslations(), true);
  assert.equal(model.allTranslations.peek(), false);
  assert.equal(model.moreTranslationsLabel(), "+2 more");

  model.toggleAllTranslations();
  assert.equal(model.allTranslations.peek(), true);
  assert.equal(model.moreTranslationsLabel(), "Show less");

  await model.answer("STAY");
  assert.equal(model.current().id, "1");
  assert.equal(model.allTranslations.peek(), false);
  assert.equal(model.hasMoreTranslations(), false);
});

test("starting again or going back hides the other translations", async () => {
  const model = createPracticeModel({ getVocis: async () => [kuusi] }, undefined, keepOrder);
  await model.load();
  model.start(2);
  model.reveal();
  model.toggleAllTranslations();

  model.back();
  assert.equal(model.allTranslations.peek(), false);

  model.start(2);
  model.reveal();
  model.toggleAllTranslations();
  model.start(2);
  assert.equal(model.allTranslations.peek(), false);
});

test("editing reorders the translations of the running card", async () => {
  const model = createPracticeModel(
    {
      getVocis: async () => [kuusi],
      updateVoci: async (id, voci) => ({ ...kuusi, ...voci }),
    },
    undefined,
    keepOrder,
  );
  await model.load();
  model.start(2);
  model.reveal();

  model.editCurrent();
  model.edit.moveTranslation(model.edit.translations.peek()[1], -1);
  await model.edit.save();

  assert.equal(model.currentTranslation(), "fir");
  assert.deepEqual(model.currentOtherTranslations().map((t) => t.text), ["spruce", "Christmas tree"]);
  assert.equal(model.words.peek()[0].translations[0].text, "fir");
});

const tulla = {
  id: "t",
  original: "tulla",
  pos: "verb",
  ipa: "/ˈtulːɑˣ/",
  grammar: { kotusType: 67, verbGroup: 3, stem: "tule", pastParticiple: "tullut" },
  translations: [
    { text: "to come", note: "move nearer", labels: ["intransitive"] },
    { text: "to become", note: null, labels: [] },
  ],
  examples: [],
  level: 1,
};

test("a card shows the part of speech, and after the reveal the grammar and the main translation with its note and labels", async () => {
  const model = createPracticeModel(
    { getVocis: async () => [tulla], practiceVoci: async () => tulla },
    undefined,
    keepOrder,
  );
  await model.load();
  model.start(1);

  assert.equal(model.currentPos(), "verb");
  assert.deepEqual(model.currentGrammar(), ["type 3", "stem tule-", "pp. tullut", "Kotus 67"]);
  assert.deepEqual(model.currentFirstTranslation(), {
    text: "to come",
    note: "move nearer",
    labels: "intransitive",
  });
  assert.deepEqual(model.currentOtherTranslations(), [{ text: "to become", note: null, labels: "" }]);
});

test("a card of a word without part of speech, grammar or translations shows none", async () => {
  const bare = { id: "b", original: "moi", pos: null, translations: [], examples: [], level: 1 };
  const model = createPracticeModel(
    { getVocis: async () => [bare], practiceVoci: async () => bare },
    undefined,
    keepOrder,
  );
  await model.load();
  model.start(1);

  assert.equal(model.currentPos(), "");
  assert.deepEqual(model.currentGrammar(), []);
  assert.equal(model.currentFirstTranslation(), null);
});

test("a sense of a word with others shows which one it is, and after the reveal the others", async () => {
  const abc = [
    { id: "f", original: "abc", translations: [{ text: "f" }], sensePosition: 1, level: 1, examples: [] },
    {
      id: "d",
      original: "abc",
      translations: [{ text: "d" }, { text: "e" }],
      sensePosition: 0,
      level: 2,
      examples: [],
    },
    { id: "g", original: "abc", translations: [{ text: "g" }], sensePosition: 2, level: 3, examples: [] },
  ];
  const model = createPracticeModel(
    { getVocis: async () => abc, practiceVoci: async (id) => abc.find((w) => w.id === id) },
    undefined,
    keepOrder,
  );
  await model.load();
  model.start(1); // only sense f is at level 1, the others still count

  assert.equal(model.current().id, "f");
  assert.equal(model.currentSenseLabel(), "sense 2 of 3");
  assert.deepEqual(model.currentOtherSenses(), ["d", "g"]);
});

test("a word with one sense has no sense label and no other senses", async () => {
  const model = createPracticeModel(
    { getVocis: async () => [tulla], practiceVoci: async () => tulla },
    undefined,
    keepOrder,
  );
  await model.load();
  model.start(1);

  assert.equal(model.currentSenseLabel(), "");
  assert.deepEqual(model.currentOtherSenses(), []);
});

test("a sense with an example asks for its meaning with the sentence, the word in bold", async () => {
  const paistaa = [
    { id: "1", original: "paistaa", translations: [{ text: "to shine" }], sensePosition: 0, level: 1,
      examples: ["Aurinko paistaa.", "Aurinko paistoi."] },
    { id: "2", original: "paistaa", translations: [{ text: "to fry" }], sensePosition: 1, level: 1, examples: [] },
  ];
  const model = createPracticeModel(
    { getVocis: async () => paistaa, practiceVoci: async (id) => paistaa.find((w) => w.id === id) },
    undefined,
    keepOrder,
    () => 0,
  );
  await model.load();
  model.start(1);

  assert.deepEqual(model.currentSenseExample(), [
    { text: "Aurinko ", bold: false },
    { text: "paistaa", bold: true },
    { text: ".", bold: false },
  ]);

  model.setPrompt("sentence"); // the card shows a sentence already
  assert.equal(model.currentSenseExample(), null);
  model.setPrompt("word");

  model.reveal();
  await model.answer("STAY");
  assert.equal(model.current().id, "2"); // no example: the card says which sense instead
  assert.equal(model.currentSenseExample(), null);
  assert.equal(model.currentSenseLabel(), "sense 2 of 2");
});

const phrases = [
  {
    id: "p1",
    title: null,
    lines: [{ speaker: null, text: "Hyvää huomenta!", translation: "Good morning!" }],
    level: 1,
  },
  {
    id: "p2",
    title: "At the café",
    lines: [
      { speaker: "Anna", text: "Yksi kahvi, kiitos.", translation: "One coffee, please." },
      { speaker: "Myyjä", text: "Ole hyvä.", translation: "Here you are." },
    ],
    level: 2,
  },
];

/** A phrase service whose practicePhrase applies the level rules like the backend. */
function fakePhraseService(calls = []) {
  return {
    getPhrases: async () => phrases,
    practicePhrase: async (id, result) => {
      calls.push([id, result]);
      const phrase = phrases.find((p) => p.id === id);
      const level = { KNOWN: Math.min(phrase.level + 1, 4), STAY: phrase.level, RESET: 1 }[result];
      return { ...phrase, level };
    },
  };
}

async function withPhrases({ wordCalls = [], phraseCalls = [], shuffle = keepOrder } = {}) {
  const model = createPracticeModel(
    fakeService(wordCalls),
    {},
    shuffle,
    () => 0,
    undefined,
    fakePhraseService(phraseCalls),
  );
  await model.load();
  return model;
}

test("load tags words and phrases with their kind", async () => {
  const model = await withPhrases();
  assert.deepEqual(model.words.peek().map((w) => w.kind), ["word", "word", "word"]);
  assert.deepEqual(model.phrases.peek().map((p) => [p.id, p.kind]), [["p1", "phrase"], ["p2", "phrase"]]);
});

test("load sets error when the phrases fail to load", async () => {
  const model = createPracticeModel(fakeService(), {}, keepOrder, () => 0, undefined, { getPhrases: failing });
  await model.load();
  assert.equal(model.error.peek(), "offline");
});

test("the source starts at words, so phrases are only practiced once chosen", async () => {
  const model = await withPhrases();
  assert.equal(model.source.peek(), "words");
  assert.equal(model.practicesWords(), true);

  model.start(1);
  assert.equal(model.cardCount(), 2);
  assert.equal(model.currentKind(), "word");
});

test("countAt and countLabel count the items of the chosen source", async () => {
  const model = await withPhrases();
  assert.equal(model.countAt(1), 2);
  assert.equal(model.countLabel(1), "2 words");
  assert.equal(model.countLabel(3), "1 word");

  model.setSource("phrases");
  assert.equal(model.countAt(1), 1);
  assert.equal(model.countAt(3), 0);
  assert.equal(model.countLabel(1), "1 phrase");
  assert.equal(model.countLabel(4), "0 phrases");
  assert.equal(model.practicesWords(), false);

  model.setSource("both");
  assert.equal(model.countAt(1), 3);
  assert.equal(model.countAt(2), 1);
  assert.equal(model.countLabel(1), "2 words · 1 phrase");
  assert.equal(model.countLabel(2), "0 words · 1 phrase");
  assert.equal(model.practicesWords(), true);
});

test("start with the phrases source practices only phrases of the level", async () => {
  const model = await withPhrases();
  model.setSource("phrases");

  model.start(2);

  assert.equal(model.phase(), "practice");
  assert.equal(model.cardCount(), 1);
  assert.equal(model.currentKind(), "phrase");
  assert.equal(model.currentPhrase().id, "p2");
  assert.deepEqual(model.currentLines().map((l) => l.speaker), ["Anna", "Myyjä"]);
  assert.equal(model.currentIsScene(), true);

  model.back();
  model.start(3); // only a word is at level 3
  assert.equal(model.phase(), "choose");
});

test("the both source mixes words and phrases in one shuffled queue", async () => {
  let shuffled;
  const model = await withPhrases({
    shuffle: (items) => {
      shuffled = items;
      return [items[2], items[0], items[1]];
    },
  });
  model.setSource("both");

  model.start(1);

  assert.deepEqual(shuffled.map((i) => [i.kind, i.id]), [["word", "1"], ["word", "2"], ["phrase", "p1"]]);
  assert.equal(model.cardCount(), 3);
  assert.equal(model.currentKind(), "phrase");
  assert.equal(model.currentIsScene(), false);
});

test("answer practices a word or a phrase by its kind and updates it in its own list", async () => {
  const wordCalls = [];
  const phraseCalls = [];
  const model = await withPhrases({ wordCalls, phraseCalls, shuffle: (items) => [items[2], items[0], items[1]] });
  model.setSource("both");
  model.start(1);

  model.reveal();
  await model.answer("KNOWN"); // the phrase p1
  assert.deepEqual(phraseCalls, [["p1", "KNOWN"]]);
  assert.deepEqual(wordCalls, []);
  assert.deepEqual(
    model.phrases.peek().map((p) => [p.id, p.level, p.kind]),
    [["p1", 2, "phrase"], ["p2", 2, "phrase"]],
  );
  assert.equal(model.words.peek().length, 3, "the words are left alone");

  model.reveal();
  await model.answer("STAY"); // the word 1
  assert.deepEqual(wordCalls, [["1", "STAY"]]);
  assert.deepEqual(phraseCalls, [["p1", "KNOWN"]]);
  assert.equal(model.words.peek().find((w) => w.id === "1").kind, "word");

  assert.equal(model.countAt(1), 2); // the words 1 and 2; p1 moved on to level 2
  assert.equal(model.countLabel(2), "0 words · 2 phrases");
  assert.deepEqual(model.results.peek(), { KNOWN: 1, STAY: 1, RESET: 0, REDO: 0, DONE: 0 });
});

test("a phrase card has no word derivations: no senses, sentence, grammar, forms or editor", async () => {
  const model = await withPhrases();
  model.setSource("phrases");
  model.setPrompt("sentence");
  model.start(2);
  model.reveal();

  assert.deepEqual(model.currentExamples(), []);
  assert.equal(model.cardSentence(), null);
  assert.equal(model.noSentence(), false);
  assert.equal(model.currentSenseLabel(), "");
  assert.equal(model.currentSenseExample(), null);
  assert.deepEqual(model.currentOtherSenses(), []);
  assert.equal(model.currentTranslation(), "");
  assert.equal(model.currentFirstTranslation(), null);
  assert.equal(model.currentPos(), "");
  assert.deepEqual(model.currentGrammar(), []);
  assert.deepEqual(model.currentOtherTranslations(), []);
  assert.equal(model.hasMoreTranslations(), false);
  assert.equal(model.moreTranslationsLabel(), "");

  await model.showForms();
  assert.equal(model.shownForms(), null);
  model.editCurrent();
  assert.equal(model.edit.editing.peek(), null);
});

test("a word card has no phrase lines", async () => {
  const model = await withPhrases();
  model.start(1);
  assert.equal(model.currentPhrase(), null);
  assert.deepEqual(model.currentLines(), []);
  assert.equal(model.currentIsScene(), false);
});

test("an edited word keeps its kind in the running session", async () => {
  const service = {
    ...fakeService(),
    updateVoci: async (id, voci) => ({ ...words.find((w) => w.id === id), ...voci }),
  };
  const model = createPracticeModel(service, {}, keepOrder, () => 0, undefined, fakePhraseService());
  await model.load();
  model.setSource("both");
  model.start(1);

  model.editCurrent();
  model.edit.translations.peek()[0].text.update("kiitos paljon");
  await model.edit.save();

  assert.equal(model.currentKind(), "word");
  assert.equal(model.currentTranslation(), "kiitos paljon");
  assert.equal(model.words.peek().find((w) => w.id === "1").kind, "word");
  assert.equal(model.countAt(1), 3);
});

test("the source stays for the next session, clear resets it and drops the phrases", async () => {
  const model = await withPhrases();
  model.setSource("phrases");
  model.start(1);
  model.back();
  assert.equal(model.source.peek(), "phrases");

  model.clear();
  assert.equal(model.source.peek(), "words");
  assert.deepEqual(model.phrases.peek(), []);
});

test("a requested level starts with the chosen source", async () => {
  const model = createPracticeModel(fakeService(), {}, keepOrder, () => 0, undefined, fakePhraseService());
  model.setSource("phrases");
  model.request(1);

  await model.load();

  assert.equal(model.phase(), "practice");
  assert.equal(model.current().id, "p1");
});

/** plays the current scene card to its end; the user's own turns are revealed first */
function playThrough(scene) {
  scene.begin();
  while (scene.phase() === "play") {
    scene.revealTurn();
    scene.next();
  }
}

test("a scene card is a role play; a word or plain phrase card has none", async () => {
  const model = await withPhrases();
  model.setSource("both");

  model.start(1);
  assert.equal(model.currentKind(), "word");
  assert.equal(model.currentScene(), null);

  model.start(2);
  assert.equal(model.currentKind(), "phrase");
  assert.equal(model.currentIsScene(), true);
  const scene = model.currentScene();
  assert.deepEqual(scene.roles(), ["Anna", "Myyjä"]);
  assert.equal(scene.role.peek(), "Myyjä");
  assert.equal(scene.phase(), "role");
});

test("a scene card is revealed only after its last turn, then the answer sets the level of the scene", async () => {
  const phraseCalls = [];
  const model = await withPhrases({ phraseCalls });
  model.setSource("phrases");
  model.start(2);
  const scene = model.currentScene();

  scene.begin();
  await model.answer("KNOWN"); // the scene is not played yet
  assert.deepEqual(phraseCalls, []);
  assert.equal(model.revealed.peek(), false);

  playThrough(scene);
  assert.equal(model.revealed.peek(), true);

  await model.answer("KNOWN");
  assert.deepEqual(phraseCalls, [["p2", "KNOWN"]]);
  assert.equal(model.phrases.peek().find((p) => p.id === "p2").level, 3);
  assert.equal(model.phase(), "done");
  assert.equal(model.currentScene(), null);
});

test("every scene card gets its own role play, also after an earlier one was played", async () => {
  const scenes = [
    { id: "s1", title: "One", lines: [{ speaker: "A", text: "a", translation: "a" }, { speaker: "B", text: "b", translation: "b" }], level: 1 },
    { id: "s2", title: "Two", lines: [{ speaker: "C", text: "c", translation: "c" }, { speaker: "D", text: "d", translation: "d" }], level: 1 },
  ];
  const service = {
    getPhrases: async () => scenes,
    practicePhrase: async (id) => ({ ...scenes.find((s) => s.id === id), level: 2 }),
  };
  const model = createPracticeModel(fakeService(), {}, keepOrder, () => 0, undefined, service);
  await model.load();
  model.setSource("phrases");
  model.start(1);

  const first = model.currentScene();
  assert.equal(first.title, "One");
  playThrough(first);
  await model.answer("STAY");

  const second = model.currentScene();
  assert.notEqual(second, first);
  assert.equal(second.title, "Two");
  assert.equal(second.phase(), "role");
  assert.equal(model.revealed.peek(), false);
});

test("back and clear drop the scene of the running card", async () => {
  const model = await withPhrases();
  model.setSource("phrases");
  model.start(2);
  model.back();
  assert.equal(model.currentScene(), null);

  model.start(2);
  model.clear();
  assert.equal(model.currentScene(), null);
});

const taggedWords = [
  { id: "1", original: "leipä", translations: [{ text: "bread" }], level: 1, tags: ["food"] },
  { id: "2", original: "toimisto", translations: [{ text: "office" }], level: 1, tags: ["work"] },
  { id: "3", original: "juusto", translations: [{ text: "cheese" }], level: 2, tags: ["food", "dairy"] },
  { id: "4", original: "talo", translations: [{ text: "house" }], level: 1 },
];
const taggedPhrases = [
  { id: "p1", title: null, lines: [{ speaker: null, text: "Hyvää ruokahalua!", translation: "Enjoy!" }], level: 1, tags: ["food"] },
  { id: "p2", title: null, lines: [{ speaker: null, text: "Hei!", translation: "Hi!" }], level: 1, tags: [] },
];

async function withTags(shuffle = keepOrder) {
  const model = createPracticeModel(
    { getVocis: async () => taggedWords },
    {},
    shuffle,
    () => 0,
    undefined,
    { getPhrases: async () => taggedPhrases },
  );
  await model.load();
  return model;
}

test("the tag starts at all; tagOptions offers All and every tag of the words and phrases", async () => {
  const model = await withTags();
  assert.equal(model.tag.peek(), null);
  assert.equal(model.isTag(null), true);
  assert.deepEqual(
    model.tagOptions().map((o) => o.tag),
    [null, "dairy", "food", "work"],
  );
  assert.equal(model.tagOptions()[0].label, "All");
});

test("countAt and countLabel only count items with the chosen tag, for every source", async () => {
  const model = await withTags();
  assert.equal(model.countAt(1), 3);

  model.setTag("food");
  assert.equal(model.isTag("food"), true);
  assert.equal(model.countAt(1), 1);
  assert.equal(model.countAt(2), 1);
  assert.equal(model.countLabel(1), "1 word");

  model.setSource("phrases");
  assert.equal(model.countAt(1), 1);
  assert.equal(model.countLabel(1), "1 phrase");

  model.setSource("both");
  assert.equal(model.countAt(1), 2);
  assert.equal(model.countLabel(1), "1 word · 1 phrase");

  model.setTag("work");
  assert.equal(model.countLabel(1), "1 word · 0 phrases");

  model.setTag(null);
  assert.equal(model.countAt(1), 5);
});

test("start practices only the items with the chosen tag", async () => {
  let shuffled;
  const model = await withTags((items) => {
    shuffled = items;
    return [...items];
  });
  model.setSource("both");
  model.setTag("food");

  model.start(1);

  assert.deepEqual(shuffled.map((item) => item.id), ["1", "p1"]);
  assert.equal(model.cardCount(), 2);

  model.back();
  model.setTag("dairy");
  model.start(1); // no item at level 1 has it
  assert.equal(model.phase(), "choose");
});

test("the tag stays for the next session and clear resets it", async () => {
  const model = await withTags();
  model.setTag("work");
  model.start(1);
  model.back();
  assert.equal(model.tag.peek(), "work");

  model.clear();
  assert.equal(model.tag.peek(), null);
});

test("tagOptions is empty without tags and keeps a chosen tag no item has any more", async () => {
  const model = await loaded();
  assert.deepEqual(model.tagOptions(), []);

  model.setTag("gone");
  assert.deepEqual(
    model.tagOptions().map((o) => o.tag),
    [null, "gone"],
  );
});

test("a session has at most size cards, picked at random from the level", async () => {
  let shuffled;
  const model = createPracticeModel(fakeService(), {}, (items) => {
    shuffled = items;
    return [...items].reverse();
  });
  await model.load();
  assert.equal(model.size.peek(), 20);

  model.setSize(1);
  model.start(1);

  assert.deepEqual(shuffled.map((w) => w.id), ["1", "2"], "the whole level is shuffled before the cut");
  assert.equal(model.cardCount(), 1);
  assert.equal(model.current().id, "2");
});

test("a size larger than the level practices the whole level", async () => {
  const model = await loaded();
  model.setSize(50);
  model.start(1);
  assert.equal(model.cardCount(), 2);
});

test("setSize takes whole numbers of at least 1 and falls back to the default", async () => {
  const model = await loaded();
  model.setSize("7");
  assert.equal(model.size.peek(), 7);
  model.setSize("2.6");
  assert.equal(model.size.peek(), 3);
  for (const bad of ["", "  ", "abc", "0", "-3"]) {
    model.setSize("7");
    model.setSize(bad);
    assert.equal(model.size.peek(), 20, `"${bad}"`);
  }
});

test("the size is kept between sessions and reset by clear", async () => {
  const model = await loaded();
  model.setSize(1);
  model.start(1);
  model.back();
  assert.equal(model.size.peek(), 1);

  model.clear();
  assert.equal(model.size.peek(), 20);
});

test("press: any key reveals the card, but not a modifier, Tab, Escape or a function key", async () => {
  const model = await loaded();
  model.start(1);

  for (const key of ["Shift", "Control", "Tab", "Escape", "F5", "Unidentified"]) {
    assert.equal(model.press(key), false, key);
    assert.equal(model.revealed.peek(), false, key);
  }
  assert.equal(model.press("x"), true);
  assert.equal(model.revealed.peek(), true);
});

test("press: the arrow keys answer a revealed card, left redo, down leave as is, right knew it", async () => {
  const calls = [];
  const model = createPracticeModel(fakeService(calls), {}, keepOrder, Math.random, undefined, undefined, 0);
  await model.load();
  model.start(1); // 1, 2

  model.press(" ");
  assert.equal(model.press("ArrowLeft"), true);
  await settle();
  assert.equal(model.current().id, "2");
  assert.deepEqual(model.tally(), { todo: 1, redo: 1, done: 0, total: 2 });

  model.press("Enter");
  assert.equal(model.press("ArrowRight"), true);
  await settle();
  assert.deepEqual(calls, [["2", "KNOWN"]]);

  model.press("a");
  assert.equal(model.press("ArrowDown"), true);
  await settle();
  assert.deepEqual(calls, [["2", "KNOWN"], ["1", "STAY"]]);
  assert.equal(model.phase(), "done");
});

test("press: other keys do nothing on a revealed card, and arrows do not answer before the reveal", async () => {
  const calls = [];
  const model = await loaded(fakeService(calls));
  model.start(1);
  model.reveal();

  assert.equal(model.press("ArrowUp"), false);
  assert.equal(model.press("x"), false);
  assert.deepEqual(calls, []);
  assert.equal(model.current().id, "1");

  model.back();
  model.start(1);
  model.press("ArrowRight"); // reveals only
  assert.equal(model.revealed.peek(), true);
  assert.deepEqual(calls, []);
});

test("press does nothing while choosing a level or on a scene before it is played", async () => {
  const model = await withPhrases();
  assert.equal(model.press("x"), false);

  model.setSource("phrases");
  model.start(2); // the scene p2
  assert.equal(model.press("x"), false);
  assert.equal(model.revealed.peek(), false);
});

/** lets a key press's answer, given after the press delay, run */
function settle(ms = 0) {
  return new Promise((resolve) => setTimeout(resolve, ms + 5));
}

test("press marks the answer as pressed, gives it after the delay, and ignores keys and clicks meanwhile", async () => {
  const calls = [];
  const model = createPracticeModel(fakeService(calls), {}, keepOrder, Math.random, undefined, undefined, 30);
  await model.load();
  model.start(1);
  model.reveal();

  assert.equal(model.press("ArrowRight"), true);
  assert.equal(model.pressed.peek(), "KNOWN");
  assert.equal(model.press("ArrowLeft"), false, "a second key waits for the first");
  await model.answer("STAY");
  assert.deepEqual(calls, [], "nothing is given before the delay, not even a click");

  await settle(30);
  assert.deepEqual(calls, [["1", "KNOWN"]]);
  assert.equal(model.pressed.peek(), null);
  assert.equal(model.current().id, "2");
});

test("back drops a key press that is about to answer", async () => {
  const calls = [];
  const model = createPracticeModel(fakeService(calls), {}, keepOrder, Math.random, undefined, undefined, 30);
  await model.load();
  model.start(1);
  model.reveal();

  model.press("ArrowDown");
  model.back();
  await settle(30);

  assert.deepEqual(calls, []);
  assert.equal(model.pressed.peek(), null);
});

/** a local time in December 2026, as the ISO timestamp the server sends */
const december = (day, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();

const dueWord = (id, level, levelChangedAt, tags = []) => ({
  id,
  original: `sana${id}`,
  translations: [{ text: `word${id}` }],
  level,
  levelChangedAt,
  tags,
});

/** a model at a local time; an answer applies the level rules and stamps that time, like the backend */
async function recommending(vocis, { now = new Date(2026, 11, 22, 9), saved = [], shuffle = keepOrder } = {}) {
  const practice = (items) => async (id, result) => {
    const item = items.find((i) => i.id === id);
    const level = { KNOWN: Math.min(item.level + 1, 4), STAY: item.level, RESET: 1 }[result];
    return { ...item, level, levelChangedAt: now.toISOString() };
  };
  const model = createPracticeModel(
    { getVocis: async () => vocis, practiceVoci: practice(vocis) },
    {},
    shuffle,
    () => 0,
    undefined,
    { getPhrases: async () => saved, practicePhrase: practice(saved) },
    0,
    () => now,
  );
  await model.load();
  return model;
}

for (const [level, days] of [[1, 1], [2, 2], [3, 3], [4, 7]]) {
  test(`a level ${level} item is due ${days} calendar day(s) after its last answer and stays due`, async () => {
    const vocis = [dueWord("1", level, december(1, 20))];
    const at = async (...time) => (await recommending(vocis, { now: new Date(2026, 11, ...time) })).hasRecommended();

    assert.equal(await at(1 + days - 1, 23, 59), false, "the day before");
    assert.equal(await at(1 + days, 0, 0), true, "from midnight, although answered in the evening");
    assert.equal(await at(1 + days + 14, 12), true, "overdue");
  });
}

test("days are counted right when the clocks change in between", async () => {
  const zone = process.env.TZ;
  process.env.TZ = "Europe/Helsinki"; // changes on 29 March and 25 October 2026
  try {
    for (const [month, day] of [[2, 28], [9, 24]]) {
      const vocis = [dueWord("1", 2, new Date(2026, month, day, 23, 30).toISOString())];
      const before = await recommending(vocis, { now: new Date(2026, month, day + 1, 23, 59) });
      assert.equal(before.hasRecommended(), false);
      const due = await recommending(vocis, { now: new Date(2026, month, day + 2, 0, 0) });
      assert.equal(due.hasRecommended(), true);
    }
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test("the recommendation sums up what is due per level, without levels that have nothing due", async () => {
  const model = await recommending([
    dueWord("1", 1, december(21)),
    dueWord("2", 1, december(20)),
    dueWord("3", 1, december(22, 8)), // today
    dueWord("4", 2, december(21)), // due tomorrow
    dueWord("5", 4, december(15)),
  ]);
  assert.equal(model.recommendedLabel(), "2 level 1 · 1 level 4");
});

test("with nothing due the recommendation says so and does not start", async () => {
  const model = await recommending([dueWord("1", 1, december(22, 8))]);
  assert.equal(model.hasRecommended(), false);
  assert.equal(model.recommendedLabel(), "Nothing due today");

  model.startRecommended();

  assert.equal(model.phase(), "choose");
});

test("the recommendation follows the source and the tag", async () => {
  const phrase = { ...phrases[0], levelChangedAt: december(1), tags: ["food"] };
  const model = await recommending(
    [dueWord("1", 1, december(1), ["food"]), dueWord("2", 2, december(1))],
    { saved: [phrase] },
  );
  assert.equal(model.recommendedLabel(), "1 level 1 · 1 level 2");
  model.setSource("both");
  assert.equal(model.recommendedLabel(), "2 level 1 · 1 level 2");
  model.setTag("food");
  assert.equal(model.recommendedLabel(), "2 level 1");
  model.setSource("phrases");
  assert.equal(model.recommendedLabel(), "1 level 1");

  model.startRecommended();
  assert.equal(model.cardCount(), 1);
  assert.equal(model.currentPhrase().id, "p1");
});

test("a recommended session shuffles all due items of every level together, whatever the size", async () => {
  const model = await recommending(
    [
      dueWord("1", 1, december(1)),
      dueWord("2", 2, december(1)),
      dueWord("3", 3, december(22, 8)),
      dueWord("4", 4, december(1)),
    ],
    { shuffle: (items) => [...items].reverse() },
  );
  model.setSize(1);

  model.startRecommended();

  assert.equal(model.phase(), "practice");
  assert.equal(model.levelLabel(), "Recommended");
  assert.equal(model.cardCount(), 3);
  const seen = [];
  while (model.phase() === "practice") {
    seen.push(model.current().id);
    await answerCard(model, "KNOWN");
  }
  assert.deepEqual(seen, ["4", "2", "1"]);
  assert.equal(model.doneTitle(), "Done with today's recommendations!");

  model.back();
  assert.equal(model.phase(), "choose");
  assert.equal(model.levelLabel(), "");
  assert.equal(model.hasRecommended(), false);
});

test("after Stop only unanswered items are recommended; left as is counts as answered, redo does not", async () => {
  const model = await recommending([
    dueWord("1", 1, december(1)),
    dueWord("2", 2, december(1)),
    dueWord("3", 3, december(1)),
  ]);
  model.startRecommended();
  await answerCard(model, "STAY"); // 1
  await answerCard(model, "REDO"); // 2

  model.back();

  assert.equal(model.recommendedLabel(), "1 level 2 · 1 level 3");
});

test("a level session after a recommended one has the level's cards and labels", async () => {
  const model = await recommending([dueWord("1", 1, december(1)), dueWord("2", 2, december(22, 8))]);
  model.startRecommended();
  model.back();

  model.start(2);

  assert.equal(model.current().id, "2");
  assert.equal(model.levelLabel(), "Level 2 · Learning");
  await answerCard(model, "STAY");
  assert.equal(model.doneTitle(), "Done with level 2!");
});

test("by tags: any of the picked tags counts, of every level and the chosen source", async () => {
  const model = await withTags();
  assert.deepEqual(model.pickableTags(), ["dairy", "food", "work"]);
  assert.equal(model.pickedLabel(), "Choose one or more tags");
  assert.equal(model.canPracticeTags(), false);

  model.togglePicked("dairy");
  assert.equal(model.isPicked("dairy"), true);
  assert.equal(model.pickedLabel(), "1 word");
  model.togglePicked("food"); // word 3 has both tags and counts once
  model.togglePicked("work");
  assert.equal(model.pickedLabel(), "3 words");
  model.setSource("both");
  assert.equal(model.pickedLabel(), "3 words · 1 phrase");
  model.setSource("phrases");
  model.togglePicked("food");
  assert.equal(model.pickedLabel(), "0 phrases");
  assert.equal(model.canPracticeTags(), false);
});

test("by tags: a session has items of all levels, whatever tag the levels are limited to", async () => {
  const model = await withTags();
  model.setTag("work");
  model.togglePicked("food");
  model.togglePicked("dairy");

  model.startTags();

  assert.equal(model.phase(), "practice");
  assert.equal(model.cardCount(), 2);
  assert.equal(model.current().id, "1");
  assert.equal(model.levelLabel(), "#food, #dairy");
  assert.equal(model.doneTitle(), "Done with #food, #dairy!");

  model.back();
  assert.equal(model.phase(), "choose");
  assert.equal(model.isPicked("food"), true, "kept for the next session");
  model.start(1);
  assert.equal(model.levelLabel(), "Level 1 · Unknown");
});

test("by tags: the number of cards cuts the shuffled items, all takes every one", async () => {
  const vocis = Array.from({ length: 25 }, (_, i) => dueWord(String(i), 1, december(1), ["food"]));
  const model = await recommending(vocis, { shuffle: (items) => [...items].reverse() });
  model.togglePicked("food");

  model.startTags();
  assert.equal(model.cardCount(), 20, "the default");
  model.back();

  model.setTagSize("2");
  model.startTags();
  assert.equal(model.cardCount(), 2);
  assert.equal(model.current().id, "24", "shuffled before the cut");
  model.back();

  for (const all of [null, "", "0", "abc"]) {
    model.setTagSize("2");
    model.setTagSize(all);
    assert.equal(model.tagSize.peek(), null, `${all}`);
  }
  model.startTags();
  assert.equal(model.cardCount(), 25);
  assert.equal(model.size.peek(), 20, "the size of level sessions is its own");
});

test("by tags: nothing starts without a match, clear drops the picked tags and the number", async () => {
  const model = await withTags();
  model.startTags();
  assert.equal(model.phase(), "choose");

  model.togglePicked("food");
  model.setTagSize(3);
  model.clear();
  assert.equal(model.isPicked("food"), false);
  assert.equal(model.tagSize.peek(), 20);
});

test("levels off: a card only offers redo and done, also after many redos", async () => {
  const model = await loaded();
  model.toggleProgression();
  model.start(3); // only word 3
  assert.deepEqual(model.answers(), ["REDO", "DONE"]);

  for (let i = 0; i < 4; i++) await answerCard(model, "REDO");
  assert.deepEqual(model.answers(), ["REDO", "DONE"]);
});

test("levels off: done finishes a word or phrase without telling the server", async () => {
  const wordCalls = [];
  const phraseCalls = [];
  const model = await withPhrases({ wordCalls, phraseCalls });
  model.setSource("both");
  model.toggleProgression();
  model.start(1); // words 1 and 2, phrase p1

  for (const id of ["1", "2", "p1"]) {
    assert.equal(model.current().id, id);
    await answerCard(model, "DONE");
  }

  assert.equal(model.phase(), "done");
  assert.deepEqual(model.results.peek(), { KNOWN: 0, STAY: 0, RESET: 0, REDO: 0, DONE: 3 });
  assert.deepEqual([wordCalls, phraseCalls], [[], []]);
  assert.equal(model.countAt(1), 3);
});

test("levels off: a redone card comes again until it is done", async () => {
  const model = await loaded();
  model.toggleProgression();
  model.start(1);

  await answerCard(model, "REDO"); // 1
  await answerCard(model, "DONE"); // 2
  assert.equal(model.current().id, "1");
  assert.deepEqual(model.tally(), { todo: 0, redo: 1, done: 1, total: 2 });
  await answerCard(model, "DONE");

  assert.equal(model.phase(), "done");
  assert.deepEqual(model.results.peek(), { KNOWN: 0, STAY: 0, RESET: 0, REDO: 1, DONE: 2 });
});

test("a session ignores the answers it does not offer", async () => {
  const calls = [];
  const model = await loaded(fakeService(calls));
  model.start(1);
  await answerCard(model, "DONE");
  assert.equal(model.current().id, "1", "done needs the levels off");
  model.back();

  model.toggleProgression();
  model.start(1);
  for (const result of ["KNOWN", "STAY", "RESET"]) {
    await answerCard(model, result);
    assert.equal(model.current().id, "1", result);
  }
  assert.deepEqual(calls, []);
});

test("levels off: left redoes, right is done, down does nothing", async () => {
  const calls = [];
  const model = createPracticeModel(fakeService(calls), {}, keepOrder, Math.random, undefined, undefined, 0);
  await model.load();
  model.toggleProgression();
  model.start(1);
  model.acknowledgeLevelsOff();

  model.press(" ");
  assert.equal(model.press("ArrowDown"), false);
  assert.equal(model.press("ArrowLeft"), true);
  await settle();
  assert.equal(model.current().id, "2");

  model.press(" ");
  assert.equal(model.press("ArrowRight"), true);
  assert.equal(model.pressed.peek(), "DONE");
  await settle();
  assert.equal(model.current().id, "1");
  assert.deepEqual(model.results.peek(), { KNOWN: 0, STAY: 0, RESET: 0, REDO: 1, DONE: 1 });
  assert.deepEqual(calls, []);
});

test("levels off: recommended and tag sessions change nothing, so due items stay due", async () => {
  const model = await recommending([dueWord("1", 1, december(1), ["food"]), dueWord("2", 2, december(1), ["food"])]);
  const before = model.words.peek();
  model.togglePicked("food");

  for (const [start, label] of [
    [model.startRecommended, "Recommended · Levels off"],
    [model.startTags, "#food · Levels off"],
  ]) {
    model.toggleProgression();
    start();
    assert.equal(model.levelLabel(), label);
    await answerCard(model, "DONE");
    await answerCard(model, "DONE");
    assert.equal(model.phase(), "done");
    model.back();
    assert.deepEqual(model.words.peek(), before);
    assert.equal(model.recommendedLabel(), "1 level 1 · 1 level 2");
  }
});

test("the level progression is only switched while choosing and is back on after the session", async () => {
  const model = await loaded();
  assert.equal(model.progression.peek(), true);
  model.start(3);
  model.toggleProgression();
  assert.equal(model.progression.peek(), true, "not during a session");
  assert.equal(model.levelLabel(), "Level 3 · Familiar");
  model.back();

  model.toggleProgression();
  assert.equal(model.levelLabel(), "", "no label while choosing");
  model.start(3);
  assert.equal(model.levelLabel(), "Level 3 · Familiar · Levels off");
  await answerCard(model, "DONE");
  model.toggleProgression();
  assert.equal(model.phase(), "done");
  assert.equal(model.progression.peek(), false, "stays off in the summary");
  model.back();
  assert.equal(model.progression.peek(), true);

  model.toggleProgression();
  model.clear();
  assert.equal(model.progression.peek(), true);

  model.toggleProgression();
  model.request(1);
  await model.load();
  assert.equal(model.phase(), "practice");
  assert.equal(model.progression.peek(), true, "a requested level changes levels");
});

test("levels off: every session starts with a notice, and keys wait until it is acknowledged", async () => {
  const model = await loaded();
  model.start(1);
  assert.equal(model.levelsOffNotice.peek(), false, "not with level progression");
  model.back();

  for (let session = 0; session < 2; session++) {
    model.toggleProgression();
    assert.equal(model.levelsOffNotice.peek(), false, "not while choosing");
    model.start(1);
    assert.equal(model.levelsOffNotice.peek(), true);
    assert.equal(model.press(" "), false);
    assert.equal(model.revealed.peek(), false);

    model.acknowledgeLevelsOff();
    assert.equal(model.levelsOffNotice.peek(), false);
    assert.equal(model.press(" "), true);
    model.back();
  }

  model.toggleProgression();
  model.start(1);
  model.back();
  assert.equal(model.levelsOffNotice.peek(), false, "stopping drops it");
});

/** the texts of the overview of each part, which must be as many as tally() counts; closes the overview again */
function overviewTexts(model) {
  const texts = {};
  for (const part of ["todo", "redo", "done"]) {
    model.openOverview(part);
    texts[part] = model.overviewEntries().map((entry) => entry.text);
    model.closeOverview();
    assert.equal(texts[part].length, model.tally()[part], part);
  }
  return texts;
}

test("overview: lists the cards of each part in the order they come up or were finished", async () => {
  const { model } = await recording(); // Haus, danke
  assert.deepEqual(overviewTexts(model), { todo: ["Haus", "danke"], redo: [], done: [] });

  await answerCard(model, "REDO"); // Haus comes again
  assert.deepEqual(overviewTexts(model), { todo: ["danke"], redo: ["Haus"], done: [] });

  await answerCard(model, "REDO"); // both redone, shuffled: danke, Haus
  assert.equal(model.current().original, "danke");
  assert.deepEqual(overviewTexts(model), { todo: [], redo: ["danke", "Haus"], done: [] });

  await answerCard(model, "KNOWN");
  assert.deepEqual(overviewTexts(model), { todo: [], redo: ["Haus"], done: ["danke"] });
});

test("overview: a redone card is listed once as done, in the order the cards were finished", async () => {
  const model = await withPhrases();
  model.setSource("both");
  model.start(1); // danke, Haus, Hyvää huomenta!

  await answerCard(model, "REDO"); // danke
  await answerCard(model, "KNOWN"); // Haus
  await answerCard(model, "KNOWN"); // Hyvää huomenta!
  assert.deepEqual(overviewTexts(model), { todo: [], redo: ["danke"], done: ["Haus", "Hyvää huomenta!"] });
});

test("overview: follows a shuffle of the cards still to come", async () => {
  const { model } = await recording();
  model.shuffleRest();
  assert.deepEqual(overviewTexts(model).todo, ["danke", "Haus"]);
});

test("overview: works without level progression", async () => {
  const model = await loaded();
  model.toggleProgression();
  model.start(1);
  model.acknowledgeLevelsOff();
  await answerCard(model, "DONE");
  assert.deepEqual(overviewTexts(model), { todo: ["Haus"], redo: [], done: ["danke"] });
});

test("overview: entries show and hide their translation, all hidden when it opens again", async () => {
  const model = await loaded();
  model.start(1);
  model.openOverview("todo");
  const [first, second] = model.overviewEntries().map((entry) => entry.key);
  assert.equal(model.isOverviewOpened(first), false);

  model.toggleOverviewEntry(first);
  model.toggleOverviewEntry(second);
  assert.equal(model.isOverviewOpened(first), true);
  assert.equal(model.isOverviewOpened(second), true);

  model.toggleOverviewEntry(first);
  assert.equal(model.isOverviewOpened(first), false);
  assert.equal(model.isOverviewOpened(second), true);

  model.closeOverview();
  assert.deepEqual(model.overviewEntries(), []);
  model.openOverview("todo");
  assert.equal(model.isOverviewOpened(second), false);
});

test("overview: opens only in a session, for a part with cards and not while an answer is given", async () => {
  let finish;
  const service = { ...fakeService(), practiceVoci: () => new Promise((resolve) => (finish = resolve)) };
  const model = await loaded(service);
  model.openOverview("todo");
  assert.equal(model.overview.peek(), null, "not while choosing");

  model.start(1);
  model.openOverview("done");
  assert.equal(model.overview.peek(), null, "nothing done yet");

  const answering = answerCard(model, "KNOWN");
  model.openOverview("todo");
  assert.equal(model.overview.peek(), null, "not while an answer is given");
  finish({ ...words[0], level: 2 });
  await answering;

  model.openOverview("done");
  assert.equal(model.overview.peek(), "done");
  model.back();
  assert.equal(model.overview.peek(), null, "stopping closes it");
});

test("overview: looking changes nothing in the session, and keys do nothing meanwhile", async () => {
  const calls = [];
  const model = await loaded(fakeService(calls));
  model.start(1);
  model.openOverview("todo");
  model.toggleOverviewEntry(model.overviewEntries()[0].key);

  assert.equal(model.press(" "), false);
  assert.equal(model.revealed.peek(), false);
  assert.equal(model.current().id, "1");
  assert.deepEqual(calls, []);

  model.closeOverview();
  assert.equal(model.press(" "), true);
});

test("overview: a word has all its translations and says which sense it is", async () => {
  const vocis = [
    { id: "1", original: "kuusi", translations: [{ text: "six" }], sensePosition: 0, level: 1 },
    { id: "2", original: "kuusi", translations: [{ text: "spruce" }, { text: "fir" }], sensePosition: 1, level: 1 },
    { id: "3", original: "talo", translations: [], level: 1 },
  ];
  const model = await loaded({ ...fakeService(), getVocis: async () => vocis });
  model.start(1);
  model.openOverview("todo");

  const entries = model.overviewEntries();
  assert.deepEqual(entries.map((entry) => entry.senseLabel), ["sense 1 of 2", "sense 2 of 2", ""]);
  assert.deepEqual(entries.map((entry) => entry.translations.map((t) => t.text)), [["six"], ["spruce", "fir"], []]);
});

test("overview: a phrase has its text and translation, a scene its title and lines", async () => {
  const model = await withPhrases();
  model.setSource("phrases");
  model.start(1);
  model.openOverview("todo");
  const [phrase] = model.overviewEntries();
  assert.equal(phrase.text, "Hyvää huomenta!");
  assert.deepEqual(phrase.translations.map((t) => t.text), ["Good morning!"]);
  assert.deepEqual(phrase.lines, []);
  model.back();

  model.start(2);
  model.openOverview("todo");
  const [scene] = model.overviewEntries();
  assert.equal(scene.text, "At the café");
  assert.deepEqual(scene.lines, phrases[1].lines);
});

/** a random that gives these numbers in turn, then 0 */
const randomOf = (...numbers) => () => numbers.shift() ?? 0;

/** words of level 1, some with examples, senses or without a translation, and the phrases */
const directionWords = [
  { id: "1", original: "talo", translations: [{ text: "house" }, { text: "building" }], level: 1, pos: "noun",
    tags: ["home"], examples: ["Talo on iso."], levelChangedAt: "2026-01-01T10:00:00Z" },
  { id: "2", original: "vesi", translations: [{ text: "water" }], level: 1, tags: ["home"], examples: [],
    levelChangedAt: "2026-01-01T10:00:00Z" },
];

async function withDirection(direction, { list = directionWords, random = () => 0, service = {} } = {}) {
  const model = createPracticeModel(
    { getVocis: async () => list, practiceVoci: async (id) => list.find((w) => w.id === id), ...service },
    { forms: async () => [] },
    keepOrder,
    random,
    undefined,
    fakePhraseService(),
    0,
    () => new Date("2026-02-01T10:00:00Z"),
  );
  await model.load();
  model.setDirection(direction);
  return model;
}

test("direction: Finnish comes first until another one is chosen, which stays until clear", async () => {
  const model = await withPhrases();
  assert.equal(model.direction.peek(), "finnish");
  model.start(1);
  assert.equal(model.asksFinnish(), false);
  assert.equal(model.showsFinnish(), true);
  model.back();

  model.setDirection("translation");
  model.start(1);
  assert.equal(model.asksFinnish(), true);
  model.back();
  assert.equal(model.asksFinnish(), false);
  model.start(1);
  assert.equal(model.asksFinnish(), true);

  model.clear();
  assert.equal(model.direction.peek(), "finnish");
});

test("direction: a translation-first word hides its Finnish until the reveal", async () => {
  const model = await withDirection("translation");
  model.start(1);

  assert.equal(model.showsFinnish(), false);
  assert.equal(model.currentTranslation(), "house");
  assert.equal(model.moreTranslationsLabel(), "+1 more");
  await model.showForms();
  assert.equal(model.shownForms(), null);

  assert.equal(model.press("x"), true);
  assert.equal(model.asksFinnish(), true);
  assert.equal(model.showsFinnish(), true);
  await model.showForms();
  assert.equal(model.shownForms().voci.original, "talo");

  await model.answer("KNOWN");
  assert.equal(model.current().id, "2");
  assert.equal(model.showsFinnish(), false);
});

test("direction: a translation-first card has no sense hints, which contain the word", async () => {
  const senses = directionWords.map((word) => ({ ...word, original: "kuusi" }));
  const model = await withDirection("finnish", { list: senses });
  model.start(1);
  assert.notEqual(model.currentSenseExample(), null);
  assert.equal(model.currentSenseLabel(), "sense 1 of 2");
  model.back();

  model.setDirection("translation");
  model.start(1);
  assert.equal(model.currentSenseExample(), null);
  assert.equal(model.currentSenseLabel(), "");
});

test("direction: the sentence prompt only matters for Finnish-first cards", async () => {
  // the first two numbers draw the directions: talo translation first, vesi Finnish first
  const model = await withDirection("mixed", { random: randomOf(0.2, 0.7) });
  model.setPrompt("sentence");
  model.start(1);
  assert.equal(model.choosesPrompt(), true);
  assert.equal(model.cardSentence(), null);
  model.reveal();
  await model.answer("STAY");
  assert.equal(model.noSentence(), true); // vesi, Finnish first without a sentence
  model.back();

  model.setDirection("translation");
  assert.equal(model.choosesPrompt(), false);
  model.start(1);
  model.reveal();
  await model.answer("STAY");
  assert.equal(model.noSentence(), false);
  model.back();

  model.setDirection("finnish");
  assert.equal(model.choosesPrompt(), true);
  model.setSource("phrases");
  assert.equal(model.choosesPrompt(), false);
});

test("direction: mixed draws one per card, which keeps it after a redo and a shuffle", async () => {
  const model = await withDirection("mixed", { random: randomOf(0.7, 0.2) });
  model.start(1);
  const seen = [];
  const see = () => seen.push([model.current().id, model.asksFinnish()]);

  see();
  model.reveal();
  await model.answer("REDO");
  see();
  model.shuffleRest();
  see();
  model.reveal();
  await model.answer("REDO");
  see();

  assert.deepEqual(seen, [["1", false], ["2", true], ["2", true], ["1", false]]);
});

test("direction: recommended and tag sessions follow it", async () => {
  const model = await withDirection("translation");
  model.startRecommended();
  assert.equal(model.phase(), "practice");
  assert.equal(model.asksFinnish(), true);
  model.back();

  model.togglePicked("home");
  model.startTags();
  assert.equal(model.phase(), "practice");
  assert.equal(model.asksFinnish(), true);
});

test("direction: a plain phrase can be translation first, a scene never is", async () => {
  const model = await withDirection("translation");
  model.setSource("phrases");
  model.start(1);
  assert.equal(model.asksFinnish(), true);
  assert.equal(model.showsFinnish(), false);
  model.reveal();
  assert.equal(model.showsFinnish(), true);
  model.back();

  model.start(2);
  assert.equal(model.currentIsScene(), true);
  assert.equal(model.asksFinnish(), false);
});

test("direction: a word without a translation shows its Finnish, also once an edit removes it", async () => {
  const list = [{ id: "1", original: "talo", translations: [], level: 1 }, directionWords[1]];
  const model = await withDirection("translation", {
    list,
    service: { updateVoci: async (id) => ({ ...list.find((w) => w.id === id), translations: [] }) },
  });
  model.start(1);
  assert.equal(model.asksFinnish(), false);
  model.reveal();
  await model.answer("STAY");

  assert.equal(model.asksFinnish(), true);
  model.reveal();
  model.editCurrent();
  model.edit.original.update("vedet");
  await model.edit.save();
  assert.deepEqual(model.current().translations, []);
  assert.equal(model.asksFinnish(), false);
});
