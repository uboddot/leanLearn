import { test } from "node:test";
import assert from "node:assert/strict";
import { CHART, createLevelTimelineModel, stackedAreas, timeline } from "../models/LevelTimelineModel.js";

/** local time, as the user sees it */
const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).toISOString();
const change = (vociId, level, changedAt) => ({ vociId, level, changedAt });
const counts = (days) => days.map((day) => day.counts);
const NOW = new Date(2026, 11, 10, 15); // 10 Dec 2026, afternoon

test("timeline is empty for no changes, one row per day ending today", () => {
  const days = timeline([], 3, NOW);
  assert.equal(days.length, 3);
  assert.deepEqual(counts(days), [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);
  assert.deepEqual(days.at(-1).date, new Date(2026, 11, 10));
  assert.deepEqual(days[0].date, new Date(2026, 11, 8));
});

test("a word counts from the day it was added, at its latest level that day", () => {
  const days = timeline(
    [
      change("talo", 1, at(2026, 12, 9, 10)),
      change("talo", 2, at(2026, 12, 9, 18)), // same day: the day ends at level 2
      change("talo", 3, at(2026, 12, 10, 9)),
    ],
    3,
    NOW,
  );
  assert.deepEqual(counts(days), [
    [0, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
  ]);
});

test("a reset moves the word back to level 1; words added before the range count from day one", () => {
  const days = timeline(
    [
      change("vesi", 1, at(2026, 1, 1)),
      change("vesi", 4, at(2026, 6, 1)),
      change("tuli", 1, at(2026, 12, 9, 12)),
      change("vesi", 1, at(2026, 12, 10, 8)), // reset today
    ],
    3,
    NOW,
  );
  assert.deepEqual(counts(days), [
    [0, 0, 0, 1],
    [1, 0, 0, 1],
    [2, 0, 0, 0],
  ]);
});

test("a change just before midnight belongs to that day, not the next", () => {
  const days = timeline(
    [change("talo", 1, at(2026, 12, 8, 23, 59)), change("talo", 2, at(2026, 12, 9, 0, 0))],
    3,
    NOW,
  );
  assert.deepEqual(counts(days), [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 1, 0, 0],
  ]);
});

test("changes at the same moment apply the lower level first (backfilled words)", () => {
  const same = at(2026, 12, 1);
  const days = timeline([change("talo", 3, same), change("talo", 1, same)], 1, NOW);
  assert.deepEqual(counts(days), [[0, 0, 1, 0]]);
});

test("stackedAreas stacks level 4 at the bottom and scales to the busiest day", () => {
  const areas = stackedAreas(
    [
      { date: new Date(), counts: [1, 0, 0, 1] },
      { date: new Date(), counts: [0, 0, 0, 4] },
    ],
    { width: 100, height: 40 },
  );
  assert.deepEqual(
    areas.map((a) => a.level),
    [1, 2, 3, 4],
  );
  // level 4: from 1 word (y 30) to 4 words (y 0), down to the baseline
  assert.equal(areas[3].d, "M0 30 L100 0 L100 40 L0 40 Z");
  // level 1 sits on top of level 4 and is gone on the second day
  assert.equal(areas[0].d, "M0 20 L100 0 L100 0 L0 30 Z");
});

test("stackedAreas draws a single day across the whole width and copes with no words", () => {
  const [, , , level4] = stackedAreas([{ date: new Date(), counts: [0, 0, 0, 0] }], {
    width: 100,
    height: 40,
  });
  assert.equal(level4.d, "M0 40 L100 40 L100 40 L0 40 Z");
});

function model(changes = []) {
  let calls = 0;
  const timelineModel = createLevelTimelineModel(
    {
      getLevelChanges: async () => {
        calls++;
        return changes;
      },
    },
    () => NOW,
  );
  return { timeline: timelineModel, calls: () => calls };
}

test("load fills the days of the selected range; the range can change", async () => {
  const { timeline: m } = model([change("talo", 1, at(2026, 12, 10, 9))]);
  assert.equal(m.loaded(), false);
  await m.load();

  assert.equal(m.loaded(), true);
  assert.equal(m.hasData(), true);
  assert.equal(m.days().length, 30);
  assert.equal(m.maxTotal(), 1);
  assert.equal(m.isRange(30), true);

  m.selectRange(90);
  assert.equal(m.days().length, 90);
  assert.equal(m.areas().length, 4);
});

test("the shown day is today until a day is hovered", async () => {
  const { timeline: m } = model([
    change("talo", 1, at(2026, 12, 1)),
    change("talo", 2, at(2026, 12, 10, 9)),
  ]);
  await m.load();

  assert.equal(m.shownLabel(), "Today");
  assert.deepEqual(m.shownDay().counts, [0, 1, 0, 0]);
  assert.equal(m.crosshairX(), null);
  assert.equal(
    m.summary(),
    "Words per level over the last 30 days. Today: 0 at level 1, 1 at level 2, 0 at level 3, 0 at level 4.",
  );

  m.hoverAt(0.5); // 0.5 × 29 rounds to index 15 of 11 Nov … 10 Dec: 26 Nov, before the word was added
  assert.equal(m.shownLabel(), "26 Nov");
  assert.deepEqual(m.shownDay().counts, [0, 0, 0, 0]);
  assert.equal(m.crosshairX(), (15 / 29) * CHART.width);

  m.hoverAt(2); // clamped to today
  assert.equal(m.shownLabel(), "Today");

  m.leave();
  assert.equal(m.crosshairX(), null);
});

test("rows list the days newest first with their total", async () => {
  const { timeline: m } = model([change("talo", 1, at(2026, 12, 10, 9))]);
  await m.load();
  const [today, yesterday] = m.rows();
  assert.deepEqual(today, { label: "10 Dec", counts: [1, 0, 0, 0], total: 1 });
  assert.equal(yesterday.total, 0);
});

test("hasData is false without words; refresh only reloads once loaded", async () => {
  const { timeline: m, calls } = model([]);
  await m.refresh();
  assert.equal(calls(), 0);

  await m.load();
  assert.equal(m.hasData(), false);
  await m.refresh();
  assert.equal(calls(), 2);
});

test("load sets error when the service fails; clear resets everything", async () => {
  const m = createLevelTimelineModel({
    getLevelChanges: async () => {
      throw new Error("offline");
    },
  });
  await m.load();
  assert.equal(m.error.peek(), "offline");
  assert.equal(m.loaded(), false);

  m.selectRange(365);
  m.clear();
  assert.equal(m.error.peek(), null);
  assert.equal(m.isRange(30), true);
});
