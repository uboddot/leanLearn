import { h } from "../../laf/index.js";
import { CHART } from "../../models/LevelTimelineModel.js";
import { LEVELS } from "../../models/PracticeModel.js";
import { linkCSS } from "../shared/util.js";

linkCSS("LevelTimeline.css", import.meta.url);

/** the levels with the counts of the shown day; doubles as the legend of the chart */
function Readout({ model }) {
  return h(
    "div",
    { class: "level-timeline__readout" },
    h("span", { class: "level-timeline__day" }, () => model.shownLabel()),
    h(
      "ul",
      { class: "level-timeline__legend" },
      LEVELS.map(({ level, label }) =>
        h(
          "li",
          { class: "level-timeline__key" },
          h("span", { class: "level-timeline__swatch", "data-level": level, "aria-hidden": "true" }),
          h("span", { class: "level-timeline__name" }, `${level} · ${label}`),
          h("strong", { class: "level-timeline__value" }, () => model.shownDay().counts[level - 1]),
        ),
      ),
    ),
  );
}

/** stacked areas per level; the pointer picks the day the readout shows */
function Plot({ model }) {
  return h(
    "div",
    { class: "level-timeline__plot" },
    h("span", { class: "level-timeline__max", "aria-hidden": "true" }, () => model.maxTotal()),
    h(
      "svg",
      {
        class: "level-timeline__svg",
        viewBox: `0 0 ${CHART.width} ${CHART.height}`,
        preserveAspectRatio: "none",
        role: "img",
        "aria-label": () => model.summary(),
        onPointerMove: (e) => {
          const box = e.currentTarget.getBoundingClientRect();
          model.hoverAt((e.clientX - box.left) / box.width);
        },
        onPointerLeave: model.leave,
      },
      [0, 1, 2, 3].map((i) =>
        h("path", {
          class: "level-timeline__area",
          "data-level": i + 1,
          d: () => model.areas()[i].d,
          "vector-effect": "non-scaling-stroke",
        }),
      ),
      h("line", {
        class: "level-timeline__crosshair",
        x1: () => model.crosshairX() ?? 0,
        x2: () => model.crosshairX() ?? 0,
        y1: 0,
        y2: CHART.height,
        visibility: () => (model.crosshairX() === null ? "hidden" : "visible"),
        "vector-effect": "non-scaling-stroke",
      }),
    ),
    h(
      "div",
      { class: "level-timeline__axis", "aria-hidden": "true" },
      h("span", {}, () => model.startLabel()),
      h("span", {}, "Today"),
    ),
  );
}

/** the same numbers as the chart, for reading them exactly */
function DataTable({ model }) {
  return h(
    "details",
    { class: "level-timeline__table" },
    h("summary", {}, "Show as table"),
    h(
      "div",
      { class: "level-timeline__table-scroll" },
      h(
        "table",
        {},
        h(
          "thead",
          {},
          h(
            "tr",
            {},
            h("th", { scope: "col" }, "Day"),
            LEVELS.map(({ level }) => h("th", { scope: "col" }, `Level ${level}`)),
            h("th", { scope: "col" }, "All"),
          ),
        ),
        h("tbody", {}, () =>
          model.rows().map((row) =>
            h(
              "tr",
              {},
              h("th", { scope: "row" }, row.label),
              row.counts.map((n) => h("td", {}, n)),
              h("td", {}, row.total),
            ),
          ),
        ),
      ),
    ),
  );
}

/** how many words were at which level over the last days */
export function LevelTimeline({ model }) {
  return h(
    "section",
    { class: "level-timeline", "aria-labelledby": "level-timeline-title" },
    h(
      "div",
      { class: "level-timeline__head" },
      h("h2", { id: "level-timeline-title", class: "level-timeline__title" }, "Words per level"),
      h(
        "div",
        { class: "level-timeline__ranges", role: "group", "aria-label": "Time range" },
        model.ranges.map(({ days, label }) =>
          h(
            "button",
            {
              type: "button",
              class: "level-timeline__range",
              "aria-pressed": () => String(model.isRange(days)),
              onClick: () => model.selectRange(days),
            },
            label,
          ),
        ),
      ),
    ),
    () => model.error.subscribe() && h("p", { class: "level-timeline__error" }, model.error),
    () => {
      if (!model.loaded()) return null;
      if (!model.hasData()) {
        return h("p", { class: "level-timeline__empty" }, "Your words show up here once you add some.");
      }
      return [h(Readout, { model }), h(Plot, { model }), h(DataTable, { model })];
    },
  );
}
