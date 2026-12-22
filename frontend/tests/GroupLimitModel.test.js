import { test } from "node:test";
import assert from "node:assert/strict";
import { Effect } from "../laf/index.js";
import { createGroupLimit } from "../models/GroupLimitModel.js";

const group = (key, size) => ({
  key,
  label: key,
  headwords: Array.from({ length: size }, (_, i) => ({ original: `${key}${i}`, senses: [] })),
});

test("a group shows its first ten headwords, the rest is left for later", () => {
  const limit = createGroupLimit();
  for (const [size, first, rest] of [
    [0, 0, 0],
    [10, 10, 0],
    [11, 10, 1],
  ]) {
    const g = group("A", size);
    assert.equal(limit.first(g).length, first);
    assert.equal(limit.rest(g).length, rest);
    assert.deepEqual([...limit.first(g), ...limit.rest(g)], g.headwords);
  }
});

test("the label offers all words, then less", () => {
  const limit = createGroupLimit();
  const g = group("A", 87);
  assert.equal(limit.label(g), "Show all 87");
  limit.toggle("A");
  assert.equal(limit.label(g), "Show less");
  limit.toggle("A");
  assert.equal(limit.label(g), "Show all 87");
});

test("toggling a group leaves the others closed and does not notify them", () => {
  const limit = createGroupLimit();
  let runs = 0;
  new Effect(() => {
    limit.isOpen("B");
    runs++;
  });

  limit.toggle("A");

  assert.equal(limit.isOpen("A"), true);
  assert.equal(limit.isOpen("B"), false);
  assert.equal(runs, 1);
});

test("clear closes open groups for those already subscribed, who can open them again", () => {
  const limit = createGroupLimit();
  const seen = [];
  new Effect(() => {
    seen.push(limit.isOpen("A"));
  });

  limit.toggle("A");
  limit.clear();
  limit.toggle("A");

  assert.deepEqual(seen, [false, true, false, true]);
});
