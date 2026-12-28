import { State } from "../laf/index.js";

const MESSAGES = {
  401: "Your login has expired. Log in again to change this.",
};

/** the login cookie is shared by all tabs, so another tab may have logged in someone else */
const OTHER_USER = "Someone else has logged in in another tab, and the setting was changed for them. Reload the page.";

/**
 * Presentation model of the profile page: the user's name and the switch for AI features.
 * @param {ReturnType<import("./AuthModel.js").createAuthModel>} auth holds the current user
 * @param {{updateMe: (changes: {usesAiFeatures: boolean}) => Promise<object>}} service
 */
export function createProfileModel(auth, service) {
  const saving = new State(false);
  const error = new State(null);
  let latest = 0; // only the newest save may show an error, and none from before clear()

  const username = () => auth.user.subscribe()?.username;
  const usesAi = () => auth.user.subscribe()?.usesAiFeatures === true;

  /** Turns AI features on or off. The switch only moves once that is saved. */
  async function toggleAi() {
    const user = auth.user.peek();
    if (!user || saving.peek()) return;
    const request = ++latest;
    saving.update(true);
    error.update(null);
    try {
      const shown = auth.replaceUser(await service.updateMe({ usesAiFeatures: !user.usesAiFeatures }));
      if (!shown && request === latest) error.update(OTHER_USER);
    } catch (e) {
      if (request === latest) error.update(MESSAGES[e.status] ?? `The setting could not be saved. ${e.message}`);
    } finally {
      if (request === latest) saving.update(false);
    }
  }

  /** Call when the page is left or the user logs out. A save still running can no longer show an error. */
  function clear() {
    latest++;
    saving.update(false);
    error.update(null);
  }

  return { username, usesAi, saving, error, toggleAi, clear };
}
