import { h } from "../../laf/index.js";
import { AuthContext } from "../../contexts.js";
import { linkCSS } from "../shared/util.js";

linkCSS("AuthForm.css", import.meta.url);

/** id of the username input, so the page can move the focus there */
export const LOGIN_FIELD_ID = "login-username";

export function AuthForm() {
  const model = AuthContext.use();

  function onSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.target);
    model.submit(data.get("username"), data.get("password"), data.get("registrationCode"));
  }

  return h(
    "form",
    { class: "auth-form", "aria-labelledby": "auth-form-title", onSubmit },
    h("h2", { id: "auth-form-title", class: "auth-form__title" }, () =>
      model.isRegister() ? "Register" : "Log in",
    ),
    h(
      "label",
      { class: "auth-form__field" },
      "Username",
      h("input", {
        id: LOGIN_FIELD_ID,
        name: "username",
        autocomplete: "username",
        required: true,
        minLength: 3,
        maxLength: 50,
      }),
    ),
    h(
      "label",
      { class: "auth-form__field" },
      "Password",
      h("input", {
        name: "password",
        type: "password",
        autocomplete: () => (model.isRegister() ? "new-password" : "current-password"),
        required: true,
        minLength: 8,
        maxLength: 72,
      }),
    ),
    () =>
      model.isRegister() &&
      h(
        "label",
        { class: "auth-form__field" },
        "Registration code",
        h("input", { name: "registrationCode", autocomplete: "off", required: true }),
      ),
    () => model.error.subscribe() && h("p", { class: "auth-form__error" }, model.error),
    h("button", { type: "submit", class: "button button--accent auth-form__submit", disabled: model.busy }, () =>
      model.isRegister() ? "Create account" : "Log in",
    ),
    h(
      "button",
      { type: "button", class: "auth-form__toggle", onClick: model.toggleMode },
      () => (model.isRegister() ? "Have an account? " : "No account? "),
      h("span", { class: "auth-form__toggle-action" }, () => (model.isRegister() ? "Log in" : "Register")),
    ),
  );
}
