import { h } from "../laf/index.js";
import { AuthContext } from "../contexts.js";
import { linkCSS } from "./util.js";

linkCSS("AuthForm.css");

export function AuthForm() {
  const model = AuthContext.use();

  function onSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.target);
    model.submit(data.get("username"), data.get("password"));
  }

  return h(
    "form",
    { class: "auth-form", onSubmit },
    h("h1", {}, () => (model.isRegister() ? "Register" : "Log in")),
    h(
      "label",
      { class: "auth-form__field" },
      "Username",
      h("input", { name: "username", autocomplete: "username", required: true, minLength: 3, maxLength: 50 }),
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
    () => model.error.subscribe() && h("p", { class: "auth-form__error" }, model.error),
    h("button", { type: "submit", class: "auth-form__submit", disabled: model.busy }, () =>
      model.isRegister() ? "Create account" : "Log in",
    ),
    h("button", { type: "button", class: "auth-form__toggle", onClick: model.toggleMode }, () =>
      model.isRegister() ? "Have an account? Log in" : "No account? Register",
    ),
  );
}
