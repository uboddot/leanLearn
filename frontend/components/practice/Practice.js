import { h } from "../../laf/index.js";
import { PracticeContext, SentenceContext } from "../../contexts.js";
import { DIRECTIONS, LEVELS, SOURCES } from "../../models/PracticeModel.js";
import { EditDialog } from "../shared/EditDialog.js";
import { FormsDialog } from "../shared/FormsDialog.js";
import { LevelsOffDialog } from "./LevelsOffDialog.js";
import { OverviewDialog } from "./OverviewDialog.js";
import { PhraseCard } from "./PhraseCard.js";
import { PracticeAnswers, RevealButton } from "./PracticeAnswers.js";
import { SceneCard } from "./SceneCard.js";
import { TagFilter } from "../shared/TagChips.js";
import { SentencePractice, SentenceStart } from "./SentencePractice.js";
import { GrammarLine, TranslationText } from "../shared/TranslationText.js";
import { linkCSS, modal } from "../shared/util.js";

linkCSS("Practice.css", import.meta.url);

const PROMPTS = [
  { mode: "word", label: "Word" },
  { mode: "sentence", label: "Sentence" },
];

/** the parts of a session in the order the progress shows them, left to right */
const TALLY = [
  { part: "todo", label: "To do" },
  { part: "redo", label: "Redo" },
  { part: "done", label: "Done" },
];

/**
 * One layer of the progress bar, out of all cards of the session; the layers lie on top of each other.
 * dir "rtl" fills it from the right.
 */
const BarLayer = ({ model, part, value, dir = "ltr" }) =>
  h("progress", {
    class: `practice__bar practice__bar--${part}`,
    dir,
    "aria-hidden": "true",
    max: () => Math.max(model.tally().total, 1),
    value,
  });

/**
 * The progress of a running session: the counts, each opening the overview of its cards, then one bar of all cards with those to do from the left,
 * then the redone ones, then those done at the right end. As cards are done, their part grows and the others
 * shrink. Each part is a layer filled from its end: done from the right, redo from the right under it.
 */
const SessionProgress = ({ model }) =>
  h(
    "div",
    { class: "practice__progress" },
    h(
      "ul",
      { class: "practice__tally", "aria-label": "Progress" },
      TALLY.map(({ part, label }) =>
        h(
          "li",
          { class: `practice__tally-item practice__tally-item--${part}` },
          h(
            "button",
            {
              type: "button",
              class: `practice__tally-count practice__tally-count--${part}`,
              title: "Show these cards",
              "aria-haspopup": "dialog",
              disabled: () => model.tally()[part] === 0,
              onClick: () => model.openOverview(part),
            },
            label,
            h("strong", {}, () => model.tally()[part]),
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "practice__bars" },
      h(BarLayer, { model, part: "redo", dir: "rtl", value: () => model.tally().redo + model.tally().done }),
      h(BarLayer, { model, part: "done", dir: "rtl", value: () => model.tally().done }),
      h(BarLayer, { model, part: "todo", value: () => model.tally().todo }),
    ),
  );

/** a group of buttons of which one is pressed, like Word / Sentence */
const Toggle = ({ label, options, pressed, onPick }) =>
  h(
    "div",
    { class: "practice__prompt", role: "group", "aria-label": label },
    options.map(({ value, label: text }) =>
      h(
        "button",
        {
          type: "button",
          class: "practice__toggle",
          "aria-pressed": () => String(pressed() === value),
          onClick: () => onPick(value),
        },
        text,
      ),
    ),
  );

/** practicing by tags: which tags, how many cards or all, and the start */
const ChooseTags = ({ model }) =>
  h(
    "li",
    { class: "practice__tags" },
    h(
      "div",
      { class: "practice__tags-head" },
      h("h2", { class: "practice__tags-title" }, "Practice by tags"),
      h("span", { class: "practice__count" }, model.pickedLabel),
    ),
    h(TagFilter, {
      label: "Tags to practice",
      options: () => model.pickableTags().map((name) => ({ value: name, label: name })),
      isSelected: model.isPicked,
      onToggle: model.togglePicked,
    }),
    h(
      "div",
      { class: "practice__tags-start" },
      h(
        "label",
        { class: "practice__size", title: "How many cards a session by tags has at most" },
        h("span", {}, "Cards"),
        h("input", {
          type: "number",
          min: 1,
          step: 1,
          inputmode: "numeric",
          placeholder: "All",
          value: () => model.tagSize.subscribe() ?? "",
          onChange: (e) => {
            model.setTagSize(e.target.value);
            e.target.value = model.tagSize.peek() ?? ""; // shows the number in use, also after an invalid entry
          },
        }),
      ),
      h(
        "button",
        {
          type: "button",
          class: "tag-chip tag-chip--toggle tag-chip--all",
          "aria-pressed": () => String(model.tagSize.subscribe() === null),
          onClick: () => model.setTagSize(null),
        },
        "All",
      ),
      h(
        "button",
        {
          type: "button",
          class: "button button--accent practice__tags-button",
          disabled: () => !model.canPracticeTags(),
          onClick: model.startTags,
        },
        "Start",
      ),
    ),
  );

function ChooseLevel({ model }) {
  return h(
    "div",
    { class: "practice__choose" },
    h(
      "div",
      { class: "practice__choose-head" },
      h("p", { class: "practice__lead" }, "Which level do you want to practice?"),
      h(
        "div",
        { class: "practice__config" },
        h(Toggle, {
          label: "What to practice",
          options: SOURCES.map(({ source, label }) => ({ value: source, label })),
          pressed: () => model.source.subscribe(),
          onPick: model.setSource,
        }),
        h(Toggle, {
          label: "What a card shows first",
          options: DIRECTIONS.map(({ direction, label }) => ({ value: direction, label })),
          pressed: () => model.direction.subscribe(),
          onPick: model.setDirection,
        }),
        h(
          "label",
          { class: "practice__size", title: "How many cards a level session has at most" },
          h("span", {}, "Cards"),
          h("input", {
            type: "number",
            min: 1,
            step: 1,
            inputmode: "numeric",
            value: model.size,
            onChange: (e) => {
              model.setSize(e.target.value);
              e.target.value = model.size.peek(); // shows the number in use, also after an invalid entry
            },
          }),
        ),
        h(
          "button",
          {
            type: "button",
            class: "practice__switch",
            role: "switch",
            title: "Off: practice with Redo and Done only, levels stay as they are",
            "aria-checked": () => String(model.progression.subscribe()),
            onClick: model.toggleProgression,
          },
          "Level progression",
        ),
      ),
    ),
    // only once the user has tags; "All" practises every item
    h(TagFilter, {
      label: "Tag to practise",
      options: () => model.tagOptions().map(({ tag, label }) => ({ value: tag, label })),
      isSelected: model.isTag,
      onToggle: model.setTag,
    }),
    h(
      "ul",
      { class: "practice__levels" },
      h(
        "li",
        {},
        h(
          "button",
          {
            type: "button",
            class: "practice__level practice__level--recommended",
            disabled: () => !model.hasRecommended(),
            onClick: model.startRecommended,
          },
          h("span", { class: "practice__level-name" }, "Practice recommended"),
          h("span", { class: "practice__count" }, model.recommendedLabel),
        ),
      ),
      // only once the user has tags
      () => model.pickableTags().length > 0 && h(ChooseTags, { model }),
      LEVELS.map(({ level, label }) =>
        h(
          "li",
          {},
          h(
            "button",
            {
              type: "button",
              class: "practice__level",
              disabled: () => model.countAt(level) === 0,
              onClick: () => model.start(level),
            },
            h("span", { class: "level-badge", "data-level": level }, level),
            h("span", { class: "practice__level-name" }, label),
            h("span", { class: "practice__count" }, () => model.countLabel(level)),
          ),
        ),
      ),
    ),
    h(SentenceStart),
  );
}

// the parts of a word card; the ones below that return a list of children are called directly, not with h()

/** the grammar of the word; reactive like the other parts, so an edit of the running card shows at once */
const Grammar = ({ model }) =>
  h("p", { class: "practice__grammar" }, () => {
    const parts = model.currentGrammar();
    return parts.length > 0 && h(GrammarLine, { parts });
  });

const FormsButton = ({ model }) =>
  h(
    "button",
    { type: "button", class: "button button--quiet practice__forms", onClick: model.showForms },
    "Show forms",
  );

/** the main translation and, on request, the other ones */
function translations(model) {
  return [
    h("p", { class: "practice__translation" }, () => {
      const translation = model.currentFirstTranslation();
      return translation && h(TranslationText, { translation });
    }),
    // a reactive child must sit directly in an element, so the toggle and the list get one each
    h("div", { class: "practice__more" }, () =>
      model.hasMoreTranslations()
        ? [
            h(
              "button",
              {
                type: "button",
                class: "button button--quiet practice__more-toggle",
                "aria-expanded": () => String(model.allTranslations.subscribe()),
                "aria-controls": "practice-other-translations",
                onClick: model.toggleAllTranslations,
              },
              model.moreTranslationsLabel,
            ),
            h("ol", { id: "practice-other-translations", class: "practice__others", start: 2 }, () =>
              model.allTranslations.subscribe()
                ? model
                    .currentOtherTranslations()
                    .map((translation) => h("li", {}, h(TranslationText, { translation })))
                : [],
            ),
          ]
        : [],
    ),
  ];
}

/** the end of a revealed card: other senses, examples, "Edit word" and the answers */
function details(model) {
  return [
    h("p", { class: "practice__other-senses" }, () => {
      const others = model.currentOtherSenses();
      return others.length > 0 && `Other senses: ${others.join(", ")}`;
    }),
    // a reactive child must sit directly in an element, not inside this array
    h("ul", { class: "practice__examples", lang: "fi" }, () =>
      model.currentExamples().map((sentence) => h("li", {}, sentence)),
    ),
    h(
      "button",
      { type: "button", class: "button button--outline practice__edit", onClick: model.editCurrent },
      "Edit word",
    ),
    h(PracticeAnswers, { model }),
  ];
}

/** what a card shows after "Show translation" */
const revealedTranslation = (model) => [h(Grammar, { model }), ...translations(model), ...details(model)];

/** what a card that asks for the word shows after "Show Finnish" */
const revealedFinnish = (model) => [
  h("p", { class: "practice__word", lang: "fi" }, () => model.current()?.original),
  h("p", { class: "practice__word-info" }, () =>
    model.current()?.ipa && h("span", { class: "practice__ipa" }, model.current().ipa),
  ),
  h(FormsButton, { model }),
  h(Grammar, { model }),
  ...details(model),
];

/** a session: head, progress and the card of the current word or phrase */
/** whether a key press is meant for something other than the card: typing, a shortcut, a focused control */
const meantForElse = (event) =>
  event.defaultPrevented ||
  event.repeat ||
  event.ctrlKey ||
  event.altKey ||
  event.metaKey ||
  Boolean(event.target.closest?.("input, textarea, select, [contenteditable]")) ||
  ((event.key === "Enter" || event.key === " ") && Boolean(event.target.closest?.("button, a")));

function Session({ model }) {
  // rendered here, so the listener below has the DOM node to check; h() alone only describes the element
  const session = h(
    "div",
    { class: "practice__session" },
    h(
      "div",
      { class: "practice__head" },
      h("span", { class: "practice__level-label" }, model.levelLabel),
      // Word / Sentence only changes word cards that show Finnish first
      () =>
        model.choosesPrompt() &&
        h(Toggle, {
          label: "Show on the card",
          options: PROMPTS.map(({ mode, label }) => ({ value: mode, label })),
          pressed: () => model.prompt.subscribe(),
          onPick: model.setPrompt,
        }),
      h(
        "div",
        { class: "practice__session-actions" },
        h(
          "button",
          {
            type: "button",
            class: "button button--outline",
            title: "Shuffle the cards still to come",
            disabled: () => !model.canShuffle() || model.busy.subscribe(),
            onClick: model.shuffleRest,
          },
          "Shuffle",
        ),
        h("button", { type: "button", class: "button button--outline", onClick: model.back }, "Stop"),
      ),
    ),
    h(SessionProgress, { model }),
    () => {
      if (model.currentKind() === "word") return h(model.asksFinnish() ? TranslationFirstCard : WordCard, { model });
      return model.currentIsScene() ? h(SceneCard, { model }) : h(PhraseCard, { model });
    },
  ).render();

  // practicing without the mouse: keys go to the model, see press(). The view is built anew for every card, so
  // a listener whose session left the page removes itself and leaves the key to the current one.
  const onKey = (event) => {
    if (!session.isConnected) {
      document.removeEventListener("keydown", onKey);
      return;
    }
    if (meantForElse(event) || model.edit.editing.peek() || model.shownForms()) return;
    if (model.press(event.key)) event.preventDefault();
  };
  document.addEventListener("keydown", onKey);
  return h(null, {}, session);
}

/** the card of a word: the word or one of its sentences; revealed, its translations */
function WordCard({ model }) {
  return h(
    "div",
    { class: "practice__card" },
    () => {
      const parts = model.cardSentence();
      return parts
        ? h(
            "p",
            { class: "practice__sentence", lang: "fi" },
            parts.map(({ text, bold }) => (bold ? h("strong", {}, text) : text)),
          )
        : h("p", { class: "practice__word", lang: "fi" }, () => model.current()?.original);
    },
    // the pronunciation and part of speech help before the reveal; the grammar would give too much away
    h("p", { class: "practice__word-info" }, () => [
      model.current()?.ipa && h("span", { class: "practice__ipa" }, model.current().ipa),
      model.currentPos() && h("em", { class: "practice__pos" }, model.currentPos()),
      // which meaning is asked, when the word has more than one and the sense no example to say it
      !model.currentSenseExample() &&
        model.currentSenseLabel() &&
        h("span", { class: "practice__sense" }, model.currentSenseLabel()),
    ]),
    h("p", { class: "practice__sense-example" }, () => {
      const parts = model.currentSenseExample();
      return (
        parts && [
          "as in “",
          h(
            "span",
            { lang: "fi" },
            parts.map(({ text, bold }) => (bold ? h("strong", {}, text) : text)),
          ),
          "”",
        ]
      );
    }),
    () =>
      model.noSentence() &&
      h("p", { class: "practice__hint" }, "No example sentence yet, add one with Edit word."),
    h(FormsButton, { model }),
    () => (model.revealed.subscribe() ? revealedTranslation(model) : h(RevealButton, { model })),
  );
}

/** the card of a word the other way round: its translation; revealed, the word */
function TranslationFirstCard({ model }) {
  return h(
    "div",
    { class: "practice__card practice__card--translation-first" },
    ...translations(model),
    h("p", { class: "practice__word-info" }, () =>
      model.currentPos() && h("em", { class: "practice__pos" }, model.currentPos()),
    ),
    () => (model.showsFinnish() ? revealedFinnish(model) : h(RevealButton, { model })),
  );
}

/** the answers the summary counts, with and without level progression */
const RESULTS = [
  { result: "KNOWN", label: "Knew it" },
  { result: "STAY", label: "Left as is" },
  { result: "REDO", label: "Redos" },
  { result: "RESET", label: "Bumped down" },
];
const RESULTS_LEVELS_OFF = [
  { result: "DONE", label: "Done" },
  { result: "REDO", label: "Redos" },
];

function Summary({ model }) {
  return h(
    "div",
    { class: "practice__card practice__summary" },
    h("h2", { class: "practice__summary-title" }, model.doneTitle),
    h("p", { class: "practice__lead" }, () =>
      model.progression.subscribe() ? "Here is how it went." : "Levels stay as they were.",
    ),
    h("ul", { class: "practice__results" }, () =>
      (model.progression.subscribe() ? RESULTS : RESULTS_LEVELS_OFF).map(({ result, label }) =>
        h(
          "li",
          { class: `practice__result practice__result--${result.toLowerCase()}` },
          h("strong", {}, () => model.results.subscribe()[result]),
          label,
        ),
      ),
    ),
    h("button", { type: "button", class: "button button--accent practice__again", onClick: model.back }, "Practice again"),
  );
}

export function Practice() {
  const model = PracticeContext.use();
  const sentences = SentenceContext.use();

  const views = { choose: ChooseLevel, practice: Session, done: Summary };
  // the title shows on the level choice; in a session the level label takes its place
  const titleShown = () => model.phase() === "choose" && !sentences.open.subscribe();

  return h(
    "section",
    { class: "practice" },
    h("h1", { class: () => (titleShown() ? "practice__title" : "visually-hidden") }, "Practice"),
    () => model.error.subscribe() && h("p", { class: "practice__error" }, model.error),
    () => (sentences.open.subscribe() ? h(SentencePractice) : h(views[model.phase()], { model })),
    () => {
      const shown = model.shownForms();
      return shown && modal(h(FormsDialog, { ...shown, onClose: model.closeForms }));
    },
    () => model.edit.editing.subscribe() && modal(h(EditDialog, { editor: model.edit })),
    () => {
      const part = model.overview.subscribe();
      return part && modal(h(OverviewDialog, { model, title: TALLY.find((t) => t.part === part).label }));
    },
    () => model.levelsOffNotice.subscribe() && modal(h(LevelsOffDialog, { onAcknowledge: model.acknowledgeLevelsOff })),
  );
}
