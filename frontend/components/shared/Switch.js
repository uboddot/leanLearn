import { h } from "../../laf/index.js";
import { linkCSS } from "./util.js";

linkCSS("Switch.css", import.meta.url);

/**
 * An on/off switch: its label, then the track. Further props, e.g. `title` or `aria-busy`, go to the button.
 * @param {{label: string, isOn: () => boolean, onToggle: () => void}} props isOn is read reactively
 */
export function Switch({ label, isOn, onToggle, ...props }) {
  return h(
    "button",
    {
      ...props,
      type: "button",
      class: "switch",
      role: "switch",
      "aria-checked": () => String(isOn()),
      onClick: onToggle,
    },
    label,
  );
}
