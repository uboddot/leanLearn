import { test } from "node:test";
import assert from "node:assert/strict";
import { createNavModel } from "../models/NavModel.js";
import { createVerbGroupsModel, INTRO, segments, VERB_GROUPS } from "../models/VerbGroupsModel.js";

const NULLABLE = ["gradation", "note"];
const FIELDS = [
  "number",
  "endings",
  "stemRule",
  "gradation",
  "example",
  "meaning",
  "present",
  "negative",
  "past",
  "pastRule",
  "pastParticiple",
  "pastParticipleRule",
  "moreExamples",
  "note",
];
// explanations mark Finnish in braces; they must not nest or stay open
const BALANCED = /^[^{}]*(\{[^{}]+\}[^{}]*)*$/;

test("there are six groups numbered 1 to 6", () => {
  assert.deepEqual(
    VERB_GROUPS.map((g) => g.number),
    [1, 2, 3, 4, 5, 6],
  );
});

test("every group has all fields filled and six present forms", () => {
  for (const group of VERB_GROUPS) {
    for (const field of FIELDS) {
      const value = group[field];
      if (NULLABLE.includes(field) && value === null) continue;
      assert.ok(value !== undefined && value !== null && value !== "", `group ${group.number}: ${field}`);
      if (Array.isArray(value)) assert.ok(value.length > 0, `group ${group.number}: ${field}`);
    }
    assert.equal(group.present.length, 6, `group ${group.number}`);
    assert.ok(group.present.every((form) => form !== ""), `group ${group.number}`);
    assert.match(group.negative, /^en /, `group ${group.number}`);
  }
});

test("explanations mark Finnish with balanced braces", () => {
  const texts = [
    ...INTRO,
    ...VERB_GROUPS.flatMap((g) =>
      [g.endings, g.stemRule, g.gradation, g.pastRule, g.pastParticipleRule, g.note].filter(Boolean),
    ),
  ];
  for (const text of texts) assert.match(text, BALANCED);
});

test("segments splits English and Finnish parts", () => {
  assert.deepEqual(segments("Drop {-a/-ä}: {puhua → puhu-}."), [
    { text: "Drop ", fi: false },
    { text: "-a/-ä", fi: true },
    { text: ": ", fi: false },
    { text: "puhua → puhu-", fi: true },
    { text: ".", fi: false },
  ]);
  assert.deepEqual(segments("{-da/-dä}"), [{ text: "-da/-dä", fi: true }]);
  assert.deepEqual(segments("no Finnish"), [{ text: "no Finnish", fi: false }]);
});

test("the selection follows the nav", () => {
  const nav = createNavModel("#/grammar/verbs");
  const model = createVerbGroupsModel(nav);
  assert.equal(model.groups.length, 6);
  assert.equal(model.selected().number, 1);
  assert.equal(model.isSelected(1), true);

  nav.sync("#/grammar/verbs/4");
  assert.equal(model.selected().number, 4);
  assert.equal(model.selected().example, "haluta");
  assert.equal(model.isSelected(4), true);
  assert.equal(model.isSelected(1), false);

  nav.sync("#/grammar/verbs/9");
  assert.equal(model.selected().number, 1);
});
