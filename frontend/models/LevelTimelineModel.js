import { State } from "../laf/index.js";

/** the time ranges the timeline offers, in days; the first is the default */
export const RANGES = [30, 90, 365];

/** 30 -> "30 days", 365 -> "1 year" */
export const rangeLabel = (days) => (days === 365 ? "1 year" : `${days} days`);

/** size of the chart's drawing area; the view stretches it to its box */
export const CHART = { width: 600, height: 160 };

/**
 * @typedef {{vociId: string, level: number, changedAt: string}} LevelChange
 * @typedef {{date: Date, counts: number[]}} Day counts[0] is level 1 ... counts[3] level 4
 */

/** local midnight `days` days after the day of `date`; day arithmetic, so DST changes don't matter */
const midnight = (date, days = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** "10 Dec" */
const formatDay = (date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * How many words were at each level at the end of each of the last `days` days, today last, in
 * local time. A word counts from its first change on, at the level of its latest change up to
 * then. Changes at the same moment apply the lower level first, so a backfilled word added at its
 * current level ends at that level.
 * @param {LevelChange[]} changes
 * @param {number} days
 * @param {Date} now
 * @returns {Day[]}
 */
export function timeline(changes, days, now = new Date()) {
  const sorted = [...changes].sort(
    (a, b) => new Date(a.changedAt) - new Date(b.changedAt) || a.level - b.level,
  );
  const today = midnight(now);
  const levels = new Map(); // vociId -> its level so far
  const counts = [0, 0, 0, 0];
  const result = [];
  let next = 0;
  for (let ago = days - 1; ago >= 0; ago--) {
    const date = midnight(today, -ago);
    const end = midnight(date, 1);
    while (next < sorted.length && new Date(sorted[next].changedAt) < end) {
      const { vociId, level } = sorted[next++];
      const before = levels.get(vociId);
      if (before) counts[before - 1]--;
      levels.set(vociId, level);
      counts[level - 1]++;
    }
    result.push({ date, counts: [...counts] });
  }
  return result;
}

const total = (day) => day.counts.reduce((sum, n) => sum + n, 0);

/** x of the i-th of n days; a single day spans the whole width */
const xOf = (i, n, width) => (n < 2 ? width * (i === 0 ? 0 : 1) : (i / (n - 1)) * width);

/**
 * Stacked areas, one per level, level 4 at the bottom so the well practiced words are the
 * foundation that grows. Coordinates are in a width × height box with y pointing down.
 * @param {Day[]} days
 * @param {{width: number, height: number}} size
 * @returns {{level: number, d: string}[]} one SVG path per level, level 1 first
 */
export function stackedAreas(days, { width, height }) {
  const points = days.length === 1 ? [days[0], days[0]] : days;
  const n = points.length;
  const max = Math.max(1, ...points.map(total));
  const y = (value) => height - (value / max) * height;
  const round = (v) => Math.round(v * 10) / 10;
  const below = (day, level) => day.counts.slice(level).reduce((sum, c) => sum + c, 0); // levels above it
  return [1, 2, 3, 4].map((level) => {
    const top = points.map((day, i) => [xOf(i, n, width), y(below(day, level - 1))]);
    const bottom = points.map((day, i) => [xOf(i, n, width), y(below(day, level))]).reverse();
    const d = [...top, ...bottom]
      .map(([px, py], i) => `${i === 0 ? "M" : "L"}${round(px)} ${round(py)}`)
      .join(" ");
    return { level, d: `${d} Z` };
  });
}

/**
 * Presentation model of the level timeline: how many words were at which level over the last 30,
 * 90 or 365 days, with the day under the pointer (or today) spelled out.
 * @param {{getLevelChanges: () => Promise<LevelChange[]>}} service
 * @param {() => Date} [now]
 */
export function createLevelTimelineModel(service, now = () => new Date()) {
  const changes = new State(null); // null until loaded
  const error = new State(null);
  const range = new State(RANGES[0]);
  const hovered = new State(null); // index of the day under the pointer, or null

  const days = () => timeline(changes.subscribe() ?? [], range.subscribe(), now());
  const loaded = () => changes.subscribe() !== null;
  /** whether there is anything to draw: some word on some day of the range */
  const hasData = () => days().some((day) => total(day) > 0);
  const areas = () => stackedAreas(days(), CHART);
  const maxTotal = () => Math.max(0, ...days().map(total));

  const shownIndex = () => hovered.subscribe() ?? days().length - 1;
  const shownDay = () => days()[shownIndex()];
  const isToday = () => shownIndex() === days().length - 1;
  /** "Today" or "10 Dec", for the day whose counts are spelled out */
  const shownLabel = () => (isToday() ? "Today" : formatDay(shownDay().date));
  /** x of the crosshair, in chart coordinates, or null while nothing is hovered */
  const crosshairX = () =>
    hovered.subscribe() === null ? null : xOf(hovered.subscribe(), days().length, CHART.width);
  const startLabel = () => formatDay(days()[0].date);

  /** "Words per level over the last 30 days. Today: 12 at level 1, 3 at level 2, …" */
  const summary = () => {
    const counts = days().at(-1).counts.map((n, i) => `${n} at level ${i + 1}`);
    return `Words per level over the last ${range.subscribe()} days. Today: ${counts.join(", ")}.`;
  };

  /** the days as table rows, newest first */
  const rows = () =>
    days()
      .map((day) => ({ label: formatDay(day.date), counts: day.counts, total: total(day) }))
      .reverse();

  async function load() {
    try {
      changes.update(await service.getLevelChanges());
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  /** reloads only once loaded, e.g. after a word was added or deleted */
  async function refresh() {
    if (changes.peek() !== null) await load();
  }

  /** @param {number} fraction pointer position across the chart, 0 (left) ... 1 (right) */
  function hoverAt(fraction) {
    const n = days().length;
    const clamped = Math.min(1, Math.max(0, fraction));
    hovered.update(Math.round(clamped * (n - 1)));
  }

  function clear() {
    changes.update(null);
    error.update(null);
    hovered.update(null);
    range.update(RANGES[0]);
  }

  return {
    error,
    range,
    ranges: RANGES.map((days) => ({ days, label: rangeLabel(days) })),
    loaded,
    hasData,
    days,
    areas,
    maxTotal,
    shownDay,
    shownLabel,
    crosshairX,
    startLabel,
    summary,
    rows,
    load,
    refresh,
    hoverAt,
    leave: () => hovered.update(null),
    isRange: (r) => range.subscribe() === r,
    selectRange: (r) => {
      hovered.update(null);
      range.update(r);
    },
    clear,
  };
}
