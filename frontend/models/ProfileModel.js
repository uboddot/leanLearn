import { State } from "../laf/index.js";

const MESSAGES = {
  401: "Your login has expired. Log in again to change this.",
};

/**
 * Presentation model of the profile page: the user's name and the switch for AI features.
 * @param {ReturnType<import("./AuthModel.js").createAuthModel>} auth holds the current user
 * @param {{updateMe: (changes: {usesAiFeatures: boolean}) => Promise<object>}} service
 */
export function createProfileModel(auth, service) {
  const saving = new State(false);
  const error = new State(null);

  const username = () => auth.user.subscribe()?.username;
  const usesAi = () => auth.user.subscribe()?.usesAiFeatures === true;

  /** Turns AI features on or off. The switch only moves once that is saved. */
  async function toggleAi() {
    const user = auth.user.peek();
    if (!user || saving.peek()) return;
    saving.update(true);
    error.update(null);
    try {
      auth.replaceUser(await service.updateMe({ usesAiFeatures: !user.usesAiFeatures }));
    } catch (e) {
      error.update(MESSAGES[e.status] ?? `The setting could not be saved. ${e.message}`);
    } finally {
      saving.update(false);
    }
  }

  /** Call when the page is left. */
  function clear() {
    error.update(null);
  }

  return { username, usesAi, saving, error, toggleAi, clear };
}
