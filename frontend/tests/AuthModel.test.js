import { test } from "node:test";
import assert from "node:assert/strict";
import { Effect } from "../laf/index.js";
import { createAuthModel } from "../models/AuthModel.js";

const anna = { id: "u1", username: "anna" };

function httpError(status) {
  const error = new Error(`Request failed: ${status}`);
  error.status = status;
  return error;
}

function stubService(overrides = {}) {
  const calls = [];
  const record =
    (name, result) =>
    async (...args) => {
      calls.push([name, ...args]);
      return result;
    };
  return {
    calls,
    me: record("me", null),
    login: record("login", anna),
    register: record("register", anna),
    logout: record("logout", undefined),
    ...overrides,
  };
}

test("init sets the logged in user and ready", async () => {
  const model = createAuthModel(stubService({ me: async () => anna }));
  assert.equal(model.ready.peek(), false);
  await model.init();
  assert.deepEqual(model.user.peek(), anna);
  assert.equal(model.ready.peek(), true);
});

test("init without session leaves user empty", async () => {
  const model = createAuthModel(stubService());
  await model.init();
  assert.equal(model.user.peek(), null);
  assert.equal(model.ready.peek(), true);
});

test("init failure sets error but still becomes ready", async () => {
  const model = createAuthModel(
    stubService({
      me: async () => {
        throw new Error("offline");
      },
    }),
  );
  await model.init();
  assert.equal(model.error.peek(), "offline");
  assert.equal(model.ready.peek(), true);
});

test("submit in login mode logs in and clears the error", async () => {
  const service = stubService();
  const model = createAuthModel(service);
  model.error.update("old error");
  await model.submit("anna", "secret123", "code");
  assert.deepEqual(service.calls, [["login", "anna", "secret123"]]);
  assert.deepEqual(model.user.peek(), anna);
  assert.equal(model.error.peek(), null);
  assert.equal(model.busy.peek(), false);
});

test("failed login shows a message and resets busy", async () => {
  const model = createAuthModel(
    stubService({
      login: async () => {
        throw httpError(401);
      },
    }),
  );
  await model.submit("anna", "wrong-pw");
  assert.equal(model.user.peek(), null);
  assert.equal(model.error.peek(), "Wrong username or password.");
  assert.equal(model.busy.peek(), false);
});

test("submit in register mode registers with the registration code", async () => {
  const service = stubService();
  const model = createAuthModel(service);
  model.toggleMode();
  await model.submit("anna", "secret123", "code");
  assert.deepEqual(service.calls, [["register", "anna", "secret123", "code"]]);
  assert.deepEqual(model.user.peek(), anna);
});

test("wrong registration code shows a message", async () => {
  const model = createAuthModel(
    stubService({
      register: async () => {
        throw httpError(403);
      },
    }),
  );
  model.toggleMode();
  await model.submit("anna", "secret123", "wrong");
  assert.equal(model.user.peek(), null);
  assert.equal(model.error.peek(), "Wrong registration code.");
});

test("taken username shows a message", async () => {
  const model = createAuthModel(
    stubService({
      register: async () => {
        throw httpError(409);
      },
    }),
  );
  model.toggleMode();
  await model.submit("anna", "secret123");
  assert.equal(model.error.peek(), "This username is already taken.");
});

test("too many attempts show a message", async () => {
  const model = createAuthModel(
    stubService({
      login: async () => {
        throw httpError(429);
      },
    }),
  );
  await model.submit("anna", "secret123");
  assert.equal(model.error.peek(), "Too many attempts. Wait a minute and try again.");
});

test("unknown errors show the error message", async () => {
  const model = createAuthModel(
    stubService({
      login: async () => {
        throw new Error("offline");
      },
    }),
  );
  await model.submit("anna", "secret123");
  assert.equal(model.error.peek(), "offline");
});

test("toggleMode switches mode and clears the error", () => {
  const model = createAuthModel(stubService());
  model.error.update("old error");
  model.toggleMode();
  assert.equal(model.mode.peek(), "register");
  assert.equal(model.isRegister(), true);
  assert.equal(model.error.peek(), null);
  model.toggleMode();
  assert.equal(model.mode.peek(), "login");
});

test("logout clears the user and goes back to login mode", async () => {
  const service = stubService();
  const model = createAuthModel(service);
  await model.submit("anna", "secret123");
  model.toggleMode();
  await model.logout();
  assert.deepEqual(service.calls.at(-1), ["logout"]);
  assert.equal(model.user.peek(), null);
  assert.equal(model.mode.peek(), "login");
});

test("loggedIn follows init, login and logout", async () => {
  const model = createAuthModel(stubService());
  await model.init();
  assert.equal(model.loggedIn.peek(), false);
  await model.submit("anna", "secret123");
  assert.equal(model.loggedIn.peek(), true);
  await model.logout();
  assert.equal(model.loggedIn.peek(), false);

  const returning = createAuthModel(stubService({ me: async () => anna }));
  await returning.init();
  assert.equal(returning.loggedIn.peek(), true);
});

test("replaceUser changes the user without notifying loggedIn", async () => {
  const model = createAuthModel(stubService({ me: async () => anna }));
  await model.init();
  let runs = 0;
  new Effect(() => {
    model.loggedIn.subscribe();
    runs++;
  });
  model.replaceUser({ ...anna, usesAiFeatures: true });
  assert.equal(model.user.peek().usesAiFeatures, true);
  assert.equal(runs, 1);
});

test("replaceUser is ignored after logout and for another user", async () => {
  const model = createAuthModel(stubService({ me: async () => anna }));
  await model.init();
  model.replaceUser({ id: "u2", username: "ben" });
  assert.deepEqual(model.user.peek(), anna);
  await model.logout();
  model.replaceUser(anna);
  assert.equal(model.user.peek(), null);
  assert.equal(model.loggedIn.peek(), false);
});
