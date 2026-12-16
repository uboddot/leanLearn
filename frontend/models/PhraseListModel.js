import { State } from "../laf/index.js";
import { createTagInputModel, hasAllTags, tagsOf } from "./TagInputModel.js";

/** as much as the backend accepts */
export const MAX_LINES = 30;
export const MAX_TITLE_LENGTH = 255;
export const MAX_SPEAKER_LENGTH = 50;
export const MAX_TEXT_LENGTH = 500;

/**
 * @typedef {import("../services/phraseService.js").Phrase} Phrase
 * @typedef {import("../services/phraseService.js").PhraseText} PhraseText
 * @typedef {{speaker: State, text: State, translation: State}} LineInput the inputs of one line
 */

/** what `editing` holds while a new phrase or scene is added */
const NEW_PHRASE = Object.freeze({ title: null, lines: [], tags: [] });

/** whether a phrase is a scene: its lines have speakers, which is all of them or none */
export const isScene = (phrase) => (phrase.lines ?? []).some((line) => Boolean(line.speaker));

/** the text of a plain phrase; its lines one after another if it has more than one */
export const phraseText = (phrase) => (phrase.lines ?? []).map((line) => line.text).join(" ");

/** the translation of a plain phrase, like phraseText */
export const phraseTranslation = (phrase) => (phrase.lines ?? []).map((line) => line.translation).join(" ");

/** "1 line", "4 lines" */
export const lineCountLabel = (phrase) => {
  const count = (phrase.lines ?? []).length;
  return count === 1 ? "1 line" : `${count} lines`;
};

/** the title of a scene; one saved without a title through the API gets a placeholder */
export const sceneTitle = (phrase) => phrase.title ?? "Untitled scene";

/** @param {{speaker?: string | null, text?: string, translation?: string}} line */
const inputOf = (line) => ({
  speaker: new State(line.speaker ?? ""),
  text: new State(line.text ?? ""),
  translation: new State(line.translation ?? ""),
});

/** @param {LineInput} line @param {"peek" | "subscribe"} read */
const isBlank = (line, read = "peek") =>
  [line.speaker, line.text, line.translation].every((input) => input[read]().trim() === "");

/** a phrase as save sends it, to tell if anything changed */
const textOf = (phrase) =>
  JSON.stringify({
    title: phrase.title ?? null,
    lines: (phrase.lines ?? []).map((l) => ({ speaker: l.speaker ?? null, text: l.text, translation: l.translation })),
    tags: [...(phrase.tags ?? [])].sort(),
  });

/**
 * Adds a phrase or a scene, or edits a saved one: a title and lines that can be added, removed and moved,
 * each with speaker, text and translation, and its tags. Plain phrases have no speakers and their title is not
 * edited; scenes have a title and a speaker on every line.
 * @param {{
 *   createPhrase: (phrase: PhraseText) => Promise<Phrase>,
 *   updatePhrase: (id: string, phrase: PhraseText) => Promise<Phrase>,
 *   getTags?: () => Promise<{name: string}[]>,
 * }} service
 * @param {(created: Phrase) => void} onCreated puts a new phrase into the list
 * @param {(updated: Phrase) => void} onSaved puts a changed phrase into the list
 */
export function createPhraseDraft(service, onCreated, onSaved) {
  const editing = new State(null); // the phrase being edited, NEW_PHRASE while adding one, or null
  const scene = new State(false); // whether the lines have speakers and there is a title
  const title = new State("");
  // one State per input, so typing in one does not re-render the list of lines
  const lines = new State([]);
  const busy = new State(false);
  // the tags of the phrase, with suggestions from the user's tags; they reload after a save
  const tags = createTagInputModel(service.getTags && (() => service.getTags()));
  const error = new State(null);
  const selectedTags = new State([]); // the filter: only phrases with all of these tags are shown

  const isNew = () => editing.subscribe() === NEW_PHRASE;
  /** whether the draft is a scene, with a title and speakers */
  const isSceneDraft = () => scene.subscribe();
  /** "Add phrase", "Edit scene", ... */
  const heading = () => `${isNew() ? "Add" : "Edit"} ${isSceneDraft() ? "scene" : "phrase"}`;

  /** the lines that are saved: entirely blank ones are dropped */
  const filledLines = (read) => lines[read]().filter((line) => !isBlank(line, read));

  /** a line is complete with text and translation, and in a scene with its speaker */
  const isComplete = (line) =>
    line.text.subscribe().trim() !== "" &&
    line.translation.subscribe().trim() !== "" &&
    (!scene.subscribe() || line.speaker.subscribe().trim() !== "");

  /** at least one line, every line that is not blank complete, and a scene needs its title */
  const canSave = () => {
    if (busy.subscribe()) return false;
    if (scene.subscribe() && title.subscribe().trim() === "") return false;
    const filled = filledLines("subscribe");
    return filled.length > 0 && filled.every(isComplete);
  };
  const canAddLine = () => lines.subscribe().length < MAX_LINES;
  /** the last line stays, so there is always one to type into */
  const canRemoveLine = () => lines.subscribe().length > 1;
  /**
   * @param {LineInput} line one of `lines`
   * @param {-1 | 1} by up or down
   */
  const canMoveLine = (line, by) => {
    const list = lines.subscribe();
    const to = list.indexOf(line) + by;
    return list.includes(line) && to >= 0 && to < list.length;
  };

  /**
   * @param {Phrase} phrase a saved phrase or NEW_PHRASE
   * @param {boolean} asScene whether the editor shows the title and speakers
   * @param {{speaker?: string | null, text?: string, translation?: string}[]} initialLines
   */
  function start(phrase, asScene, initialLines) {
    scene.update(asScene);
    title.update(phrase.title ?? "");
    lines.update(initialLines.map(inputOf));
    tags.set(phrase.tags ?? []);
    tags.loadKnownOnce();
    error.update(null);
    editing.update(phrase);
  }

  /** opens a saved phrase or scene */
  function open(phrase) {
    const list = phrase.lines ?? [];
    start(phrase, isScene(phrase), list.length > 0 ? list : [{}]);
  }

  /** opens the editor for a new plain phrase: one line, no speaker */
  function openPhrase() {
    start(NEW_PHRASE, false, [{}]);
  }

  /** opens the editor for a new scene: a title and two lines with speakers */
  function openScene() {
    start(NEW_PHRASE, true, [{}, {}]);
  }

  function close() {
    editing.update(null);
    error.update(null);
  }

  /** adds an empty line; in a scene it takes the speaker of the line before the last, as dialogues alternate */
  function addLine() {
    if (!canAddLine()) return;
    const list = lines.peek();
    const speaker = scene.peek() ? (list.at(-2)?.speaker.peek() ?? "") : "";
    lines.update([...list, inputOf({ speaker })]);
  }

  /** @param {LineInput} line one of `lines` */
  function removeLine(line) {
    if (canRemoveLine()) lines.update(lines.peek().filter((l) => l !== line));
  }

  /**
   * Moves a line one place up (-1) or down (+1).
   * @param {LineInput} line one of `lines`
   * @param {-1 | 1} by
   */
  function moveLine(line, by) {
    if (!canMoveLine(line, by)) return;
    const list = [...lines.peek()];
    const from = list.indexOf(line);
    [list[from], list[from + by]] = [list[from + by], list[from]];
    lines.update(list);
  }

  /**
   * Saves (or adds the new phrase) and closes. Values are trimmed and blank lines dropped. A plain phrase
   * keeps the title it has. An unchanged saved phrase closes without a request.
   */
  async function save() {
    const phrase = editing.peek();
    if (!phrase || !canSave()) return;
    const adding = phrase === NEW_PHRASE;
    const withSpeakers = scene.peek();
    /** @type {PhraseText} */
    const text = {
      title: withSpeakers ? title.peek().trim() : (phrase.title ?? null),
      lines: filledLines("peek").map((line) => ({
        speaker: withSpeakers ? line.speaker.peek().trim() : null,
        text: line.text.peek().trim(),
        translation: line.translation.peek().trim(),
      })),
      tags: tags.value(),
    };
    if (!adding && textOf(text) === textOf(phrase)) {
      close();
      return;
    }
    busy.update(true);
    try {
      if (adding) onCreated(await service.createPhrase(text));
      else onSaved(await service.updatePhrase(phrase.id, text));
      tags.loadKnown(); // a new tag becomes a suggestion
      close();
    } catch (e) {
      error.update(e.message);
    } finally {
      busy.update(false);
    }
  }

  return {
    editing,
    scene,
    title,
    lines,
    tags, // the tag input, see TagInputModel.js
    busy,
    error,
    isNew,
    isScene: isSceneDraft,
    heading,
    canSave,
    canAddLine,
    canRemoveLine,
    canMoveLine,
    open,
    openPhrase,
    openScene,
    close,
    addLine,
    removeLine,
    moveLine,
    save,
  };
}

/**
 * Presentation model of the phrases page: the user's phrases and scenes, newest first, filtered by tags, adding,
 * editing and deleting them.
 * @param {{
 *   getPhrases: () => Promise<Phrase[]>,
 *   createPhrase?: (phrase: PhraseText) => Promise<Phrase>,
 *   updatePhrase?: (id: string, phrase: PhraseText) => Promise<Phrase>,
 *   deletePhrase?: (id: string) => Promise<void>,
 *   getTags?: () => Promise<{name: string}[]>,
 * }} service
 */
export function createPhraseListModel(service) {
  const phrases = new State([]);
  const error = new State(null);
  const selectedTags = new State([]); // the filter: only phrases with all of these tags are shown
  const draft = createPhraseDraft(
    service,
    (created) => phrases.update([created, ...phrases.peek()]),
    (updated) => phrases.update(phrases.peek().map((p) => (p.id === updated.id ? updated : p))),
  );

  const count = () => phrases.subscribe().length;
  const countLabel = () => (count() === 1 ? "1 phrase" : `${count()} phrases`);
  /** the phrases with all selected tags, newest first */
  const shown = () => {
    const selected = selectedTags.subscribe();
    return phrases.subscribe().filter((phrase) => hasAllTags(phrase, selected));
  };
  /** the tags to filter by: those of the phrases, and a chosen one that no phrase has any more, to unselect it */
  const filterTags = () => tagsOf([...phrases.subscribe(), { tags: selectedTags.subscribe() }]);
  const isTagSelected = (tag) => selectedTags.subscribe().includes(tag);
  /** shows only phrases with this tag too, or no longer filters by it */
  function toggleTag(tag) {
    const selected = selectedTags.peek();
    selectedTags.update(selected.includes(tag) ? selected.filter((t) => t !== tag) : [...selected, tag]);
  }
  /** "No phrases yet", "No phrases have these tags", or null while there are phrases to show */
  const emptyMessage = () => {
    if (count() === 0) return "No phrases yet. Add a phrase or a whole scene.";
    return shown().length === 0 ? "No phrases have all the chosen tags." : null;
  };

  async function load() {
    try {
      phrases.update(await service.getPhrases());
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  async function remove(id) {
    try {
      await service.deletePhrase(id);
      phrases.update(phrases.peek().filter((p) => p.id !== id));
      error.update(null);
    } catch (e) {
      error.update(e.message);
    }
  }

  function clear() {
    draft.close();
    phrases.update([]);
    selectedTags.update([]);
    error.update(null);
  }

  return {
    phrases,
    selectedTags,
    shown,
    filterTags,
    isTagSelected,
    toggleTag,
    error,
    count,
    countLabel,
    emptyMessage,
    isScene,
    sceneTitle,
    lineCountLabel,
    phraseText,
    phraseTranslation,
    load,
    remove,
    clear,
    openPhrase: draft.openPhrase,
    openScene: draft.openScene,
    edit: draft.open,
    draft, // the add/edit editor, see createPhraseDraft
  };
}
