/**
 * to link components' css into html
 */
export const linkCSS = (cssRelFilePath, baseUrl = import.meta.url) => {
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
