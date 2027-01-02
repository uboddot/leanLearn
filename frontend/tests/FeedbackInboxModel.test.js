import { test } from "node:test";
import assert from "node:assert/strict";
import { createFeedbackInboxModel } from "../models/FeedbackInboxModel.js";

const feedback = (id, changes = {}) => ({
  id,
  type: "BUG",
  message: "It broke.",
  username: null,
  contact: null,
  status: "OPEN",
  issueNumber: null,
  issueUrl: null,
  createdAt: "2027-01-02T10:00:00Z",
  ...changes,
});

function httpError(status) {
  const error = new Error(`Request failed: ${status}`);
  error.status = status;
  return error;
}

/** a model with the given feedback loaded, and the calls its service got */
async function setup(list = [feedback("a"), feedback("b", { status: "RESOLVED" })], overrides = {}) {
  const calls = [];
  const stub = (name, result) => async (...args) => {
    calls.push([name, ...args]);
    return result(...args);
  };
  const byId = (id) => list.find((f) => f.id === id);
  const model = createFeedbackInboxModel({
    getFeedback: async () => list,
    setStatus: stub("setStatus", (id, status) => ({ ...byId(id), status })),
    deleteFeedback: stub("deleteFeedback", () => undefined),
    linkIssue: stub("linkIssue", (id, issueNumber) => ({ ...byId(id), issueNumber })),
    unlinkIssue: stub("unlinkIssue", (id) => ({ ...byId(id), issueNumber: null })),
    createIssue: stub("createIssue", (id) => ({ ...byId(id), issueNumber: 42 })),
    ...overrides,
  });
  await model.load();
  return { model, calls };
}

const ids = (model) => model.shown().map((f) => f.id);

test("shows open feedback first, and filters by status", async () => {
  const { model } = await setup();
  assert.deepEqual(ids(model), ["a"]);
  model.setFilter("RESOLVED");
  assert.deepEqual(ids(model), ["b"]);
  model.setFilter("ALL");
  assert.deepEqual(ids(model), ["a", "b"]);
  assert.equal(model.countOf("OPEN"), 1);
  assert.equal(model.countOf("ALL"), 2);
});

test("says why the list is empty, but not before it is loaded", async () => {
  assert.equal(createFeedbackInboxModel({}).emptyMessage(), null);
  const { model } = await setup();
  assert.equal(model.emptyMessage(), null);
  model.setFilter("IN_PROGRESS");
  assert.equal(model.emptyMessage(), "No feedback with this status.");
  assert.equal((await setup([])).model.emptyMessage(), "No feedback yet.");
});

test("names the type and the sender", async () => {
  const { model } = await setup();
  assert.equal(model.typeLabel(feedback("a", { type: "FEATURE" })), "Feature idea");
  assert.equal(model.senderLabel(feedback("a", { username: "anna" })), "anna");
  assert.equal(model.senderLabel(feedback("a", { contact: "me@example.com" })), "Visitor, me@example.com");
  assert.equal(model.senderLabel(feedback("a")), "Visitor");
});

test("resolves and reopens", async () => {
  const { model } = await setup();
  await model.setStatus(model.shown()[0], "RESOLVED");
  assert.deepEqual(ids(model), []);
  model.setFilter("RESOLVED");
  await model.setStatus(model.shown()[0], "OPEN");
  assert.equal(model.countOf("OPEN"), 1);
});

test("deletes only after a confirmation", async () => {
  const { model, calls } = await setup();
  const [a] = model.shown();
  await model.remove(a);
  assert.equal(calls.length, 0);
  model.askDelete(a);
  assert.equal(model.isConfirming(a), true);
  model.cancelDelete();
  await model.remove(a);
  assert.equal(calls.length, 0);
  model.askDelete(a);
  await model.remove(a);
  assert.deepEqual(calls, [["deleteFeedback", "a"]]);
  assert.deepEqual(ids(model), []);
});

test("links an issue by number, with or without #", async () => {
  const { model, calls } = await setup();
  const [a] = model.shown();
  model.startLinking(a);
  for (const invalid of ["", "0", "abc", "1.5", "-3", "4 2"]) {
    model.linkNumber.update(invalid);
    assert.equal(model.canLink(), false, invalid);
  }
  await model.link(a);
  assert.equal(calls.length, 0);
  model.linkNumber.update(" #17 ");
  await model.link(a);
  assert.deepEqual(calls, [["linkIssue", "a", 17]]);
  assert.equal(model.isLinking(a), false);
  assert.equal(model.shown()[0].issueNumber, 17);
});

test("unlinks an issue", async () => {
  const { model } = await setup([feedback("a", { issueNumber: 3 })]);
  await model.unlink(model.shown()[0]);
  assert.equal(model.shown()[0].issueNumber, null);
});

test("the issue draft starts with the message, without the sender", async () => {
  const { model } = await setup();
  const long = `${"word ".repeat(30)}\nsecond line`;
  model.draft.open(feedback("a", { message: long, username: "anna", contact: "me@example.com" }));
  const title = model.draft.title.peek();
  assert.ok(title.length <= 81 && title.endsWith("word…"), title);
  assert.equal(model.draft.body.peek(), long);
});

test("creates an issue and links it, leaving the status", async () => {
  const { model, calls } = await setup();
  model.draft.open(model.shown()[0]);
  model.draft.title.update(" ");
  assert.equal(model.draft.canCreate(), false);
  model.draft.title.update(" Title ");
  await model.draft.create();
  assert.deepEqual(calls, [["createIssue", "a", { title: "Title", body: "It broke." }]]);
  assert.equal(model.draft.editing.peek(), null);
  assert.equal(model.shown()[0].issueNumber, 42);
  assert.equal(model.shown()[0].status, "OPEN");
});

test("a failed issue keeps the dialog and its text", async () => {
  const { model } = await setup(undefined, {
    createIssue: async () => {
      throw httpError(503);
    },
  });
  model.draft.open(model.shown()[0]);
  await model.draft.create();
  assert.match(model.draft.error.peek(), /APP_GITHUB_TOKEN/);
  assert.notEqual(model.draft.editing.peek(), null);
  assert.equal(model.error.peek(), null);
  assert.equal(model.busy.peek(), false);
});

test("runs one change at a time", async () => {
  const { model, calls } = await setup();
  const [a] = model.shown();
  await Promise.all([model.setStatus(a, "RESOLVED"), model.setStatus(a, "IN_PROGRESS")]);
  assert.deepEqual(calls, [["setStatus", "a", "RESOLVED"]]);
});

test("a failed load shows a message", async () => {
  const { model } = await setup([], {
    getFeedback: async () => {
      throw httpError(401);
    },
  });
  assert.equal(model.error.peek(), "Your login has expired. Log in again.");
});

test("an answer after logout is ignored", async () => {
  let answer;
  const model = createFeedbackInboxModel({ getFeedback: () => new Promise((resolve) => (answer = resolve)) });
  const loading = model.load();
  model.clear();
  answer([feedback("a")]);
  await loading;
  assert.deepEqual(model.items.peek(), []);
  assert.equal(model.busy.peek(), false);
});
