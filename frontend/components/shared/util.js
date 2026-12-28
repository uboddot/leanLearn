/**
 * Links a component's CSS into the page.
 * @param {string} cssRelFilePath the CSS file, relative to the calling module
 * @param {string} baseUrl the caller's `import.meta.url`
 */
export const linkCSS = (cssRelFilePath, baseUrl) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL(cssRelFilePath, baseUrl);
  document.head.append(link);
};

/**
 * Renders a `<dialog>` element and opens it as a modal (backdrop, focus trap, Escape) once it is
 * in the document. Use as the result of a reactive child, which removes the dialog again.
 * @param {object} dialog a LafElement whose root is a `<dialog>`
 * @returns {HTMLDialogElement}
 */
export const modal = (dialog) => {
  const el = dialog.render();
  queueMicrotask(() => el.isConnected && !el.open && el.showModal());
  return el;
};

/**
 * Renders an element, e.g. an input that just appeared, and focuses it once it is in the document, so the
 * user can type straight away. `autofocus` only works for the first element on page load.
 * @param {object} element a LafElement whose root can take focus
 * @returns {HTMLElement}
 */
export const focused = (element) => {
  const el = element.render();
  queueMicrotask(() => el.isConnected && el.focus());
  return el;
};
