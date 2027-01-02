import { test } from "node:test";
import assert from "node:assert/strict";
import { createAuthModel } from "../models/AuthModel.js";
import { createProfileModel } from "../models/ProfileModel.js";

const anna = { id: "u1", username: "anna", usesAiFeatures: false, focusMode: true };

/** a profile of the logged in anna; `updateMe` saves like the backend unless overridden */
async function setup(updateMe = async (changes) => ({ ...anna, ...changes })) {
  const calls = [];
  const auth = createAuthModel({ me: async () => anna, logout: async () => {} });
  await auth.init();
  const model = createProfileModel(auth, {
    updateMe: (changes) => {
      calls.push(changes);
      return updateMe(changes);
    },
  });
  return { auth, model, calls };
}

function httpError(status) {
  const error = new Error(`Request failed: ${status}`);
  error.status = status;
  return error;
}

test("shows the name and setting of the user", async () => {
  const { model } = await setup();
  assert.equal(model.username(), "anna");
  assert.equal(model.usesAi(), false);
});

test("toggleAi saves the setting and updates the user, on and off", async () => {
  const { auth, model, calls } = await setup();
  await model.toggleAi();
  assert.equal(model.usesAi(), true);
  assert.equal(auth.user.peek().usesAiFeatures, true);
  await model.toggleAi();
  assert.equal(model.usesAi(), false);
  assert.deepEqual(calls, [{ usesAiFeatures: true }, { usesAiFeatures: false }]);
  assert.equal(model.saving.peek(), false);
});

test("toggleFocusMode saves only the focus mode", async () => {
  const { model, calls } = await setup();
  assert.equal(model.usesFocusMode(), true);
  await model.toggleFocusMode();
  assert.equal(model.usesFocusMode(), false);
  assert.equal(model.usesAi(), false);
  assert.deepEqual(calls, [{ focusMode: false }]);
});

test("a failed save keeps the old setting and shows an error, the next success clears it", async () => {
  let fail = true;
  const { model } = await setup(async (changes) => {
    if (fail) throw httpError(500);
    return { ...anna, ...changes };
  });
  await model.toggleAi();
  assert.equal(model.usesAi(), false);
  assert.equal(model.error.peek(), "The setting could not be saved. Request failed: 500");
  assert.equal(model.saving.peek(), false);
  fail = false;
  await model.toggleAi();
  assert.equal(model.usesAi(), true);
  assert.equal(model.error.peek(), null);
});

test("an expired login has its own message", async () => {
  const { model } = await setup(async () => {
    throw httpError(401);
  });
  await model.toggleAi();
  assert.equal(model.error.peek(), "Your login has expired. Log in again to change this.");
});

test("the switch moves only once saved, and clicks while saving are ignored", async () => {
  let finish;
  const { model, calls } = await setup(() => new Promise((resolve) => (finish = resolve)));
  const saved = model.toggleAi();
  assert.equal(model.saving.peek(), true);
  assert.equal(model.usesAi(), false);
  await model.toggleAi();
  assert.equal(calls.length, 1);
  finish({ ...anna, usesAiFeatures: true });
  await saved;
  assert.equal(model.usesAi(), true);
});

test("an answer after logout does not log the user back in", async () => {
  let finish;
  const { auth, model } = await setup(() => new Promise((resolve) => (finish = resolve)));
  const saved = model.toggleAi();
  await auth.logout();
  finish({ ...anna, usesAiFeatures: true });
  await saved;
  assert.equal(auth.user.peek(), null);
});

test("clear removes the error", async () => {
  const { model } = await setup(async () => {
    throw new Error("offline");
  });
  await model.toggleAi();
  model.clear();
  assert.equal(model.error.peek(), null);
});

test("a save that fails after clear shows no error and does not block the next one", async () => {
  let fail;
  const { model, calls } = await setup(() => new Promise((_, reject) => (fail = reject)));
  const first = model.toggleAi();
  const failFirst = fail;
  model.clear();
  assert.equal(model.saving.peek(), false);
  const second = model.toggleAi();
  assert.equal(calls.length, 2);
  failFirst(httpError(500));
  await first;
  assert.equal(model.error.peek(), null);
  assert.equal(model.saving.peek(), true);
  fail(httpError(500));
  await second;
  assert.equal(model.saving.peek(), false);
});

test("a save that succeeds after leaving the page still updates the user", async () => {
  let finish;
  const { model } = await setup(() => new Promise((resolve) => (finish = resolve)));
  const saved = model.toggleAi();
  model.clear();
  finish({ ...anna, usesAiFeatures: true });
  await saved;
  assert.equal(model.usesAi(), true);
  assert.equal(model.error.peek(), null);
});

test("an answer for another user, logged in in another tab, shows an error", async () => {
  const { auth, model } = await setup(async (changes) => ({ id: "u2", username: "ben", ...changes }));
  await model.toggleAi();
  assert.deepEqual(auth.user.peek(), anna);
  assert.match(model.error.peek(), /another tab/);
});
