import { h } from "../../laf/index.js";
import { ProfileContext } from "../../contexts.js";
import { Switch } from "../shared/Switch.js";
import { linkCSS } from "../shared/util.js";

linkCSS("Profile.css", import.meta.url);

/** The user's name and settings. */
export function Profile() {
  const model = ProfileContext.use();

  return h(
    "section",
    { class: "profile", "aria-labelledby": "profile-title" },
    h("h1", { id: "profile-title", class: "profile__title" }, "Profile"),
    h("p", { class: "profile__user" }, "Logged in as ", h("strong", {}, model.username)),
    h(
      "div",
      { class: "profile__setting" },
      h(Switch, {
        label: "AI features",
        isOn: model.usesAi,
        onToggle: model.toggleAi,
        // not disabled while saving: that would drop the keyboard focus
        "aria-busy": () => String(model.saving.subscribe()),
        "aria-describedby": "profile-ai-note",
      }),
      h(
        "p",
        { id: "profile-ai-note", class: "profile__note" },
        "When this is on, words you look up and words from your vocabulary are sent to Google Gemini, for example to write practice sentences.",
      ),
    ),
    h(
      "div",
      { class: "profile__setting" },
      h(Switch, {
        label: "Focus mode",
        isOn: model.usesFocusMode,
        onToggle: model.toggleFocusMode,
        "aria-busy": () => String(model.saving.subscribe()),
        "aria-describedby": "profile-focus-note",
      }),
      h(
        "p",
        { id: "profile-focus-note", class: "profile__note" },
        "Practicing on a phone shows only the card. Tap to turn it, then swipe right if you knew it, left to see it again, and up for more about the word.",
      ),
    ),
    () => model.error.subscribe() && h("p", { class: "profile__error", role: "alert" }, model.error),
  );
}
