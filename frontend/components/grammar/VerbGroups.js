import { h } from "../../laf/index.js";
import { VerbGroupsContext } from "../../contexts.js";
import { segments } from "../../models/VerbGroupsModel.js";
import { linkCSS } from "../shared/util.js";

linkCSS("VerbGroups.css", import.meta.url);

/** an explanation, with its Finnish parts marked as Finnish */
function Text({ text }) {
  return h(
    null,
    {},
    segments(text).map((s) => (s.fi ? h("span", { lang: "fi" }, s.text) : s.text)),
  );
}

/** one term of the description list: a label and an explanation, optionally led by a Finnish form */
function Item({ label, form, text }) {
  return h(
    null,
    {},
    h("dt", {}, label),
    h(
      "dd",
      {},
      form && h("strong", { class: "verb-groups__form", lang: "fi" }, form),
      form && text && " ",
      text && h(Text, { text }),
    ),
  );
}

function Present({ model, group }) {
  return h(
    "table",
    { class: "verb-groups__table" },
    h(
      "caption",
      {},
      "Present tense of ",
      h("span", { lang: "fi" }, group.example),
      ` (${group.meaning})`,
    ),
    h(
      "tbody",
      {},
      model.persons.map((person, i) =>
        h(
          "tr",
          {},
          h("th", { scope: "row", lang: "fi" }, person),
          h("td", { lang: "fi" }, group.present[i]),
        ),
      ),
    ),
  );
}

function Group({ model, group }) {
  return h(
    "article",
    { class: "verb-groups__group", "aria-labelledby": "verb-group-title" },
    h("h2", { id: "verb-group-title", class: "verb-groups__heading" }, `Group ${group.number}`),
    h(
      "dl",
      { class: "verb-groups__list" },
      h(Item, { label: "Ending", text: group.endings }),
      h(Item, { label: "Stem", text: group.stemRule }),
      h(Item, { label: "Consonant gradation", text: group.gradation ?? "None." }),
    ),
    h(Present, { model, group }),
    h(
      "dl",
      { class: "verb-groups__list" },
      h(Item, { label: "Negative", form: group.negative }),
      h(Item, { label: ["Past (", h("span", { lang: "fi" }, "minä"), ")"], form: group.past, text: group.pastRule }),
      h(Item, { label: "Past participle", form: group.pastParticiple, text: group.pastParticipleRule }),
      h(Item, { label: "More examples", form: group.moreExamples.join(", ") }),
    ),
    group.note && h("p", { class: "verb-groups__note" }, h(Text, { text: group.note })),
  );
}

/** Static grammar page: how the verbs of each of the six groups work. */
export function VerbGroups() {
  const model = VerbGroupsContext.use();

  return h(
    "section",
    { class: "verb-groups", "aria-labelledby": "verb-groups-title" },
    h("h1", { id: "verb-groups-title", class: "verb-groups__title" }, "Verb groups"),
    model.intro.map((text) => h("p", { class: "verb-groups__intro" }, h(Text, { text }))),
    h(
      "nav",
      { class: "verb-groups__options", "aria-label": "Verb group" },
      model.groups.map(({ number }) =>
        h(
          "a",
          {
            href: `#/grammar/verbs/${number}`,
            class: "verb-groups__option",
            "aria-label": `Group ${number}`,
            "aria-current": () => (model.isSelected(number) ? "page" : false),
          },
          String(number),
        ),
      ),
    ),
    () => h(Group, { model, group: model.selected() }),
  );
}
