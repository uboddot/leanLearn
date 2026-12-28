import { State } from "../laf/index.js";

const MESSAGES = {
  400: "Username needs 3 to 50 characters, password 8 to 72.",
  401: "Wrong username or password.",
  403: "Wrong registration code.",
  409: "This username is already taken.",
  429: "Too many attempts. Wait a minute and try again.",
};

/**
 * Presentation model of login, registration and the current user.
 * @param {{
 *   login: (username: string, password: string) => Promise<object>,
 *   register: (username: string, password: string, registrationCode: string) => Promise<object>,
 *   logout: () => Promise<void>,
 *   me: () => Promise<object | null>,
 * }} service
 */
export function createAuthModel(service) {
  const user = new State(null);
  /** whether there is a user; unlike `user` it does not change when the user's settings do */
  const loggedIn = new State(false);
  const ready = new State(false); // true once we know whether someone is logged in
  const mode = new State("login"); // "login" | "register"
  const error = new State(null);
  const busy = new State(false);

  const isRegister = () => mode.subscribe() === "register";

  function setUser(next) {
    user.update(next);
    loggedIn.update(next !== null);
  }

  /**
   * Shows changed settings of the current user. Ignored if they logged out or changed meanwhile.
   * @returns {boolean} whether `updated` is the current user
   */
  function replaceUser(updated) {
    if (user.peek()?.id !== updated.id) return false;
    user.update(updated);
    return true;
  }

  async function init() {
    try {
      setUser(await service.me());
    } catch (e) {
      error.update(e.message);
    } finally {
      ready.update(true);
    }
  }

  /** The registration code is only used in register mode. */
  async function submit(username, password, registrationCode) {
    busy.update(true);
    try {
      setUser(
        mode.peek() === "register"
          ? await service.register(username, password, registrationCode)
          : await service.login(username, password),
      );
      error.update(null);
    } catch (e) {
      error.update(MESSAGES[e.status] ?? e.message);
    } finally {
      busy.update(false);
    }
  }

  function toggleMode() {
    mode.update(mode.peek() === "login" ? "register" : "login");
    error.update(null);
  }

  async function logout() {
    try {
      await service.logout();
    } finally {
      setUser(null);
      mode.update("login");
    }
  }

  return { user, loggedIn, ready, mode, error, busy, isRegister, init, submit, toggleMode, logout, replaceUser };
}
