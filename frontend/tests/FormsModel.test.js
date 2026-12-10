import { test } from "node:test";
import assert from "node:assert/strict";
import { conjugation, createFormsModel, declension } from "../models/FormsModel.js";

const f = (form, ...tags) => ({ form, tags });

// trimmed real data of api.wiktapi.dev, as the backend passes it on
const TALO = [
  f("talo", "nominative", "singular"),
  f("talot", "nominative", "plural"),
  f("talo", "accusative", "nominative", "singular"),
  f("talot", "accusative", "nominative", "plural"),
  f("talon", "accusative", "genitive", "singular"),
  f("talot", "accusative", "genitive", "plural"),
  f("talon", "genitive", "singular"),
  f("talojen", "genitive", "plural"),
  f("taloon", "illative", "singular"),
  f("taloihin", "illative", "plural"),
  f("taloin", "instructive", "plural"),
  f("taloni", "first-person", "nominative", "singular", "singular-possessive"),
  f("talonsa", "nominative", "possessive", "singular", "third-person"),
];

const MENNA = [
  f("menen", "first-person", "indicative", "present", "singular"),
  f("en mene", "first-person", "indicative", "negative", "present", "singular"),
  f("menee", "indicative", "present", "singular", "third-person"),
  f("menevät", "indicative", "plural", "present", "third-person"),
  f("mennään", "indicative", "passive", "present"),
  f("ei mennä", "indicative", "negative", "passive", "present"),
  f("menin", "first-person", "indicative", "past", "singular"),
  f("olin mennyt", "first-person", "indicative", "pluperfect", "singular"),
  f("menisin", "conditional", "first-person", "present", "singular"),
  f("olisin mennyt", "conditional", "first-person", "perfect", "singular"),
  f("mene", "imperative", "present", "second-person", "singular"),
  f("älä mene", "imperative", "negative", "present", "second-person", "singular"),
  f("mennä", "infinitive", "infinitive-i"),
];

const TALOON = { word: "taloon", lemma: "talo", pos: "noun" };
const MENIN = { word: "menin", lemma: "mennä", pos: "verb" };

/** forms service stub answering with the given tables and recording its calls */
function service(tables) {
  const calls = [];
  return {
    calls,
    forms: async (lang, word) => {
      calls.push([lang, word]);
      return tables;
    },
  };
}

const plain = (...forms) => forms.map((form) => ({ form, rare: false }));

test("declension has a row per case with forms, without possessive forms", () => {
  assert.deepEqual(declension(TALO), [
    { case: "nominatiivi", singular: plain("talo"), plural: plain("talot") },
    { case: "genetiivi", singular: plain("talon"), plural: plain("talojen") },
    { case: "akkusatiivi", singular: plain("talo", "talon"), plural: plain("talot") },
    { case: "illatiivi", singular: plain("taloon"), plural: plain("taloihin") },
    { case: "instruktiivi", singular: [], plural: plain("taloin") },
  ]);
});

test("declension marks rare forms", () => {
  const rows = declension([f("hyvien", "genitive", "plural"), f("hyväin", "genitive", "plural", "rare")]);
  assert.deepEqual(rows[0].plural, [
    { form: "hyvien", rare: false },
    { form: "hyväin", rare: true },
  ]);
});

test("conjugation has affirmative and negative forms per person that has forms", () => {
  const rows = conjugation(MENNA, { mood: "indicative", tense: "present", voice: "active" });
  assert.deepEqual(rows, [
    { person: "minä", affirmative: plain("menen"), negative: plain("en mene") },
    { person: "hän", affirmative: plain("menee"), negative: [] },
    { person: "he", affirmative: plain("menevät"), negative: [] },
  ]);
});

test("passive conjugation has a single row", () => {
  assert.deepEqual(conjugation(MENNA, { mood: "indicative", tense: "present", voice: "passive" }), [
    { person: "passive", affirmative: plain("mennään"), negative: plain("ei mennä") },
  ]);
});

test("toggle loads the forms of the lemma once", async () => {
  const stub = service([{ word: "talo", pos: "noun", forms: TALO }]);
  const model = createFormsModel(stub, "fi", TALOON);

  await model.toggle();
  assert.equal(model.open.peek(), true);
  await model.toggle();
  await model.toggle();

  assert.deepEqual(stub.calls, [["fi", "talo"]]);
  assert.equal(model.isVerb(), false);
  assert.equal(model.declensionRows()[0].case, "nominatiivi");
  assert.equal(model.isLookedUp("taloon"), true);
  assert.equal(model.isLookedUp("talo"), false);
  assert.equal(model.empty(), false);
});

test("only the forms of the entry's part of speech are used", async () => {
  const model = createFormsModel(
    service([
      { word: "talo", pos: "verb", forms: MENNA },
      { word: "talo", pos: "noun", forms: TALO },
    ]),
    "fi",
    TALOON,
  );

  await model.toggle();

  assert.equal(model.declensionRows().length, 5);
  assert.deepEqual(model.posOptions(), ["noun"]);
});

test("without a part of speech every one with a table can be selected", async () => {
  const model = createFormsModel(
    service([
      { word: "talo", pos: "noun", forms: TALO },
      { word: "talo", pos: "verb", forms: MENNA },
    ]),
    "fi",
    { word: "talo", lemma: "talo" },
  );

  await model.show();
  assert.equal(model.open.peek(), true);
  assert.deepEqual(model.posOptions(), ["noun", "verb"]);
  assert.equal(model.selectedPos(), "noun");
  assert.equal(model.isVerb(), false);
  assert.equal(model.declensionRows().length, 5);

  model.selectPos("verb");
  assert.equal(model.isVerb(), true);
  assert.equal(model.conjugationRows()[0].person, "minä");
});

test("a word without table shows as empty", async () => {
  const model = createFormsModel(service([]), "fi", { word: "ja", lemma: "ja", pos: "conj" });
  assert.equal(model.empty(), false); // not loaded yet

  await model.toggle();

  assert.equal(model.empty(), true);
  assert.equal(model.hasTable(), false);
});

test("verb grid opens at the looked up form and offers the available options", async () => {
  const model = createFormsModel(service([{ word: "mennä", pos: "verb", forms: MENNA }]), "fi", MENIN);

  await model.toggle();

  assert.equal(model.isVerb(), true);
  assert.deepEqual(model.moods(), ["indicative", "conditional", "imperative"]);
  assert.equal(model.selectedMood(), "indicative");
  assert.deepEqual(model.tenses(), ["present", "past", "pluperfect"]);
  assert.equal(model.selectedTense(), "past");
  assert.deepEqual(model.voices(), ["active", "passive"]);
  assert.deepEqual(model.conjugationRows()[0].affirmative, plain("menin"));
});

test("an option the new mood lacks falls back to its first one and comes back", async () => {
  const model = createFormsModel(service([{ word: "mennä", pos: "verb", forms: MENNA }]), "fi", MENIN);
  await model.toggle();
  model.selectTense("pluperfect");
  model.selectVoice("passive");

  model.selectMood("conditional");
  assert.deepEqual(model.tenses(), ["present", "perfect"]);
  assert.equal(model.selectedTense(), "present");
  assert.deepEqual(model.voices(), ["active"]);
  assert.equal(model.selectedVoice(), "active");
  assert.deepEqual(model.conjugationRows()[0].affirmative, plain("menisin"));

  model.selectMood("indicative");
  assert.equal(model.selectedTense(), "pluperfect");
  assert.equal(model.selectedVoice(), "passive");
});

test("a verb offers its group, stem and past participle", async () => {
  const verb = { kotusType: 67, group: 3, stem: "mene", pastParticiple: "mennyt" };
  const model = createFormsModel(
    service([{ word: "mennä", pos: "verb", forms: MENNA, verb }]),
    "fi",
    MENIN,
  );
  assert.equal(model.verbInfo(), null); // not loaded yet

  await model.toggle();

  assert.deepEqual(model.verbInfo(), { group: 3, stem: "mene", pastParticiple: "mennyt" });
});

test("missing verb facts are null, and a verb without any has no info", async () => {
  const partial = createFormsModel(
    service([{ word: "mennä", pos: "verb", forms: MENNA, verb: { kotusType: 68, group: null, stem: "mene" } }]),
    "fi",
    MENIN,
  );
  await partial.toggle();
  assert.deepEqual(partial.verbInfo(), { group: null, stem: "mene", pastParticiple: null });

  const kotusTypeOnly = createFormsModel(
    service([{ word: "mennä", pos: "verb", forms: MENNA, verb: { kotusType: 68, group: null } }]),
    "fi",
    MENIN,
  );
  await kotusTypeOnly.toggle();
  assert.equal(kotusTypeOnly.verbInfo(), null);

  const without = createFormsModel(
    service([{ word: "mennä", pos: "verb", forms: MENNA, verb: null }]),
    "fi",
    MENIN,
  );
  await without.toggle();
  assert.equal(without.verbInfo(), null);
});

test("only the selected part of speech, if it is a verb, has verb info", async () => {
  const verb = { kotusType: 67, group: 3, stem: "mene", pastParticiple: "mennyt" };
  const model = createFormsModel(
    service([
      { word: "talo", pos: "noun", forms: TALO, verb: null },
      { word: "talo", pos: "verb", forms: MENNA, verb },
    ]),
    "fi",
    { word: "talo", lemma: "talo" },
  );

  await model.show();
  assert.equal(model.verbInfo(), null); // the noun is selected

  model.selectPos("verb");
  assert.deepEqual(model.verbInfo(), { group: 3, stem: "mene", pastParticiple: "mennyt" });
});

test("toggle sets error when the service fails and retries on the next open", async () => {
  let fail = true;
  const model = createFormsModel(
    {
      forms: async () => {
        if (fail) throw new Error("offline");
        return [{ word: "talo", pos: "noun", forms: TALO }];
      },
    },
    "fi",
    TALOON,
  );

  await model.toggle();
  assert.equal(model.error.peek(), "offline");
  assert.equal(model.loading.peek(), false);
  assert.equal(model.empty(), false);

  fail = false;
  await model.toggle(); // close
  await model.toggle(); // open again
  assert.equal(model.error.peek(), null);
  assert.equal(model.declensionRows().length, 5);
});
