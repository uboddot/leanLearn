import { test } from "node:test";
import assert from "node:assert/strict";
import { State } from "../laf/index.js";
import { ALPHABET, createLetterIndex } from "../models/LetterIndexModel.js";

/** an index over groups with these keys, which can change */
function indexOver(keys, enabled) {
  const groups = new State(keys.map((key) => ({ key })));
  const index = createLetterIndex(() => groups.subscribe(), enabled);
  return { index, groups };
}

/** groups stacked from `start` on the screen, each `size` pixels high */
const stacked = (keys, start, size = 100) =>
  keys.map((key, i) => ({ key, top: start + i * size, bottom: start + (i + 1) * size }));

test("the index shows the whole Finnish alphabet, the letters with words can be jumped to", () => {
  const { index } = indexOver(["A", "K", "Ä"]);
  const letters = index.letters();
  assert.deepEqual(
    letters.map((l) => l.letter),
    ALPHABET,
  );
  assert.equal(ALPHABET.at(-3), "Å");
  assert.deepEqual(
    letters.filter((l) => l.hasWords).map((l) => l.letter),
    ["A", "K", "Ä"],
  );
});

test("first letters outside the alphabet get their place, '#' last", () => {
  const { index } = indexOver(["É", "Š", "#"]);
  const letters = index.letters().map((l) => l.letter);
  assert.equal(letters.length, ALPHABET.length + 3);
  assert.equal(letters.at(-1), "#");
  assert.ok(letters.indexOf("É") > letters.indexOf("E") && letters.indexOf("É") < letters.indexOf("F"));
  assert.ok(letters.indexOf("Š") > letters.indexOf("S") && letters.indexOf("Š") < letters.indexOf("T"));
});

test("the letters follow the groups", () => {
  const { index, groups } = indexOver(["A"]);
  groups.update([{ key: "B" }]);
  assert.deepEqual(
    index.letters().filter((l) => l.hasWords).map((l) => l.letter),
    ["B"],
  );
});

test("the index is shown while the list is grouped by letter and has words", () => {
  const enabled = new State(true);
  const { index, groups } = indexOver(["A"], () => enabled.subscribe());
  assert.equal(index.shown(), true);
  enabled.update(false);
  assert.equal(index.shown(), false);
  enabled.update(true);
  groups.update([]);
  assert.equal(index.shown(), false);
});

test("the current letter is the last group that scrolled past the line, else the first", () => {
  const { index } = indexOver(["A", "B", "C"]);
  assert.equal(index.current.peek(), null);

  index.follow(stacked(["A", "B", "C"], 400), 200, 800);
  assert.equal(index.current.peek(), "A");
  assert.ok(index.isCurrent("A"));

  index.follow(stacked(["A", "B", "C"], 50), 200, 800);
  assert.equal(index.current.peek(), "B");
  assert.ok(!index.isCurrent("A"));
});

test("a letter jumped to stays current while its group is on the screen", () => {
  const { index } = indexOver(["A", "B", "C"]);
  index.jumpTo("C");
  assert.equal(index.current.peek(), "C");

  // the end of the page: C cannot scroll up to the line, B is past it
  index.follow(stacked(["A", "B", "C"], -50), 200, 800);
  assert.equal(index.current.peek(), "C");

  // scrolled back up until C is off the screen: the scrolling decides again
  index.follow(stacked(["A", "B", "C"], 700, 200), 200, 800);
  assert.equal(index.current.peek(), "A");
  index.follow(stacked(["A", "B", "C"], 400), 200, 800);
  assert.equal(index.current.peek(), "A", "C no longer sticks once it was left");
});

test("without groups nothing is current; clear forgets the letter", () => {
  const { index } = indexOver(["A"]);
  index.jumpTo("A");
  index.clear();
  assert.equal(index.current.peek(), null);
  index.follow([], 200, 800);
  assert.equal(index.current.peek(), null);
});
