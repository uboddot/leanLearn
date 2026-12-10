import { h } from "../laf/index.js";
import { VociListContext } from "../contexts.js";
import { EditDialog } from "./EditDialog.js";
import { FormsDialog } from "./FormsDialog.js";
import { linkCSS, modal } from "./util.js";

linkCSS("VociList.css");

export function VociList() {
  const model = VociListContext.use();

  return h(
    "section",
    { class: "voci-list" },
    h("h1", {}, "Vocabulary"),
    () => model.error.subscribe() && h("p", { class: "voci-list__error" }, model.error),
    h(
      "form",
      {
        class: "voci-list__form",
        onSubmit: (e) => {
          e.preventDefault();
          model.add();
        },
      },
      h("input", {
        placeholder: "Word",
        "aria-label": "Word",
        value: model.original,
        onInput: (e) => model.original.update(e.target.value),
      }),
      h("input", {
        placeholder: "Translation",
        "aria-label": "Translation",
        value: model.translation,
        onInput: (e) => model.translation.update(e.target.value),
      }),
      h("button", { type: "submit", disabled: () => !model.canAdd() }, "Add"),
    ),
    h("ul", {}, () =>
      model.vocis.subscribe().map((voci) =>
        h(
          "li",
          { class: "voci-list__item" },
          h(
            "span",
            { class: "level-badge", "data-level": voci.level, title: `Level ${voci.level} of 4` },
            voci.level,
          ),
          h("span", {}, voci.original),
          h("span", { class: "voci-list__translation" }, voci.translation),
          h(
            "button",
            {
              type: "button",
              class: "voci-list__forms",
              "aria-label": `Forms of ${voci.original}`,
              onClick: () => model.showForms(voci),
            },
            "Forms",
          ),
          h(
            "button",
            {
              type: "button",
              class: "voci-list__edit",
              "aria-label": `Edit ${voci.original}`,
              onClick: () => model.edit.open(voci),
            },
            "Edit",
          ),
          h(
            "button",
            {
              type: "button",
              class: "voci-list__delete",
              "aria-label": `Delete ${voci.original}`,
              onClick: () => model.remove(voci.id),
            },
            "×",
          ),
        ),
      ),
    ),
    () => {
      const shown = model.shownForms();
      return shown && modal(h(FormsDialog, { ...shown, onClose: model.closeForms }));
    },
    () => model.edit.editing.subscribe() && modal(h(EditDialog, { editor: model.edit })),
  );
}
