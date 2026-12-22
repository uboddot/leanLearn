import { h } from "../../laf/index.js";
import { MAX_TAG_LENGTH } from "../../models/TagInputModel.js";
import "./TagChips.js"; // links the chip styles
import { linkCSS } from "./util.js";

linkCSS("TagInput.css", import.meta.url);

let instances = 0; // for unique ids, as both editors can be in the page

/**
 * The tags of a word or phrase in its editor, for a model from TagInputModel.js: the chosen tags as chips with
 * remove buttons, an input and the suggestions under it. Enter or a comma adds the typed tag, the arrow keys
 * move through the suggestions, Backspace in the empty input removes the last tag. Enter in an empty input
 * still submits the form.
 */
export function TagInput({ model }) {
  const id = `tag-input-${++instances}`;
  const listId = `${id}-suggestions`;
  const optionId = (i) => `${id}-option-${i}`;
  const open = () => model.suggestions().length > 0;

  function onKeyDown(e) {
    if (e.key === "Enter" && (model.draft.peek().trim() !== "" || model.active.peek() >= 0)) {
      e.preventDefault(); // add the tag, do not save yet
      model.add();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && open()) {
      e.preventDefault();
      model.moveActive(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Backspace" && e.target.value === "") {
      model.removeLast();
    }
  }

  return h(
    "div",
    { class: "tag-input" },
    h("span", { id: `${id}-label`, class: "tag-input__label" }, "Tags"),
    h(
      "div",
      { class: "tag-input__box" },
      // re-renders only when a tag is added or removed, not while typing
      h("ul", { class: "tag-chips tag-input__chips", "aria-label": "Chosen tags" }, () =>
        model.tags.subscribe().map((tag) =>
          h(
            "li",
            { class: "tag-chip" },
            tag,
            h(
              "button",
              {
                type: "button",
                class: "tag-input__remove",
                "aria-label": `Remove tag ${tag}`,
                onClick: () => model.remove(tag),
              },
              "×",
            ),
          ),
        ),
      ),
      h("input", {
        id,
        class: "tag-input__field",
        role: "combobox",
        autocomplete: "off",
        "aria-labelledby": `${id}-label`,
        "aria-describedby": `${id}-hint`,
        "aria-autocomplete": "list",
        "aria-controls": listId,
        "aria-expanded": () => String(open()),
        "aria-activedescendant": () => (model.active.subscribe() >= 0 ? optionId(model.active.subscribe()) : null),
        placeholder: () => (model.isFull() ? "" : "Add a tag"),
        // the comma that separates tags fits too
        maxLength: MAX_TAG_LENGTH * 3,
        value: model.draft,
        onInput: (e) => model.input(e.target.value),
        onKeyDown,
      }),
    ),
    h("ul", { id: listId, class: "tag-input__suggestions", role: "listbox", "aria-label": "Suggested tags" }, () =>
      model.suggestions().map((tag, i) =>
        h(
          "li",
          {
            id: optionId(i),
            class: "tag-input__suggestion",
            role: "option",
            "aria-selected": () => String(model.isActive(i)),
            // keeps the focus in the input
            onMouseDown: (e) => e.preventDefault(),
            onClick: () => model.pick(tag),
          },
          tag,
        ),
      ),
    ),
    () => model.error.subscribe() && h("p", { class: "tag-input__error", role: "alert" }, model.error),
    h("p", { id: `${id}-hint`, class: "tag-input__hint" }, "Enter or a comma adds a tag, e.g. food or work."),
  );
}
