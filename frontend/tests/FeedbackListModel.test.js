import { test } from "node:test";
import assert from "node:assert/strict";
import { Effect } from "../laf/index.js";
import { createFeedbackListModel } from "../models/FeedbackListModel.js";

const feedback = (id, changes = {}) => ({
  id,
  type: "BUG",
  message: "It broke.",
  mine: false,
  status: "OPEN",
  issueNumber: null,
  issueUrl: null,
  votes: 0,
  voted: false,
  createdAt: "2027-01-02T10:00:00Z",
  ...changes,
});

async function setup(list = [feedback("a", { mine: true }), feedback("b", { votes: 2 })], overrides = {}) {
  const calls = [];
  const byId = (id) => list.find((f) => f.id === id);
  const model = createFeedbackListModel({
    getSharedFeedback: async () => list,
    vote: async (id) => {
      calls.push(["vote", id]);
      return { ...byId(id), votes: byId(id).votes + 1, voted: true };
    },
    unvote: async (id) => {
      calls.push(["unvote", id]);
      return { ...byId(id), voted: false };
    },
    ...overrides,
  });
  await model.load();
  return { model, calls };
}

const ids = (model) => model.shown().map((f) => f.id);

test("shows all feedback, or only the user's own", async () => {
  const { model } = await setup();
  assert.deepEqual(ids(model), ["a", "b"]);
  assert.equal(model.count(), 2);
  assert.equal(model.mineCount(), 1);
  model.showMine();
  assert.deepEqual(ids(model), ["a"]);
  model.showAll();
  assert.deepEqual(ids(model), ["a", "b"]);
});

test("says why the list is empty, but not before it is loaded", async () => {
  assert.equal(createFeedbackListModel({}).emptyMessage(), null);
  const { model } = await setup([feedback("b")]);
  assert.equal(model.emptyMessage(), null);
  model.showMine();
  assert.equal(model.emptyMessage(), "You have not sent any feedback yet.");
  assert.equal((await setup([])).model.emptyMessage(), "No feedback yet.");
});

test("names type and status", async () => {
  const { model } = await setup();
  assert.equal(model.typeLabel(feedback("a", { type: "FEATURE" })), "Feature idea");
  assert.equal(model.statusLabel(feedback("a", { status: "IN_PROGRESS" })), "In progress");
});

test("a thumbs up is given and taken back, without re-rendering the list", async () => {
  const { model, calls } = await setup();
  const b = model.shown()[1];
  let renders = 0;
  new Effect(() => {
    model.shown();
    renders++;
  });
  await model.toggleVote(b);
  assert.equal(model.votesOf(b), 3);
  assert.equal(model.hasVoted(b), true);
  await model.toggleVote(b);
  assert.equal(model.votesOf(b), 2);
  assert.equal(model.hasVoted(b), false);
  assert.deepEqual(calls, [["vote", "b"], ["unvote", "b"]]);
  assert.equal(renders, 1);
});

test("a double click votes once", async () => {
  const { model, calls } = await setup();
  const b = model.shown()[1];
  await Promise.all([model.toggleVote(b), model.toggleVote(b)]);
  assert.deepEqual(calls, [["vote", "b"]]);
});

test("a failed vote changes nothing and shows a message", async () => {
  const { model } = await setup(undefined, {
    vote: async () => {
      throw Object.assign(new Error("nope"), { status: 404 });
    },
  });
  const b = model.shown()[1];
  await model.toggleVote(b);
  assert.equal(model.votesOf(b), 2);
  assert.match(model.error.peek(), /has been deleted/);
});

test("an answer after logout is ignored", async () => {
  let answer;
  const model = createFeedbackListModel({ getSharedFeedback: () => new Promise((resolve) => (answer = resolve)) });
  const loading = model.load();
  model.clear();
  answer([feedback("a")]);
  await loading;
  assert.deepEqual(model.items.peek(), []);
});
