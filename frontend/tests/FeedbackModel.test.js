import { test } from "node:test";
import assert from "node:assert/strict";
import { createFeedbackModel } from "../models/FeedbackModel.js";

function setup({ sendFeedback } = {}) {
  const calls = [];
  const service = {
    sendFeedback: async (feedback) => {
      calls.push(feedback);
      return sendFeedback?.();
    },
  };
  return { calls, model: createFeedbackModel(service) };
}

function failing(status) {
  return () => {
    const error = new Error("nope");
    error.status = status;
    throw error;
  };
}

test("opens and closes", () => {
  const { model } = setup();
  model.show();
  assert.equal(model.open.peek(), true);
  model.close();
  assert.equal(model.open.peek(), false);
});

test("needs a message", async () => {
  const { model, calls } = setup();
  model.message.update("  ");
  assert.equal(model.canSend(), false);
  await model.send();
  assert.equal(calls.length, 0);
});

test("sends type and trimmed message, then sees the thank you", async () => {
  const { model, calls } = setup();
  model.show();
  model.type.update("FEATURE");
  model.message.update(" Dark mode ");
  await model.send();
  assert.deepEqual(calls, [{ type: "FEATURE", message: "Dark mode" }]);
  assert.equal(model.sent.peek(), true);
  assert.equal(model.busy.peek(), false);
  assert.equal(model.message.peek(), "");
});

test("a failure keeps the message and explains itself", async () => {
  const { model } = setup({ sendFeedback: failing(401) });
  model.message.update("Hi");
  await model.send();
  assert.match(model.error.peek(), /login has expired/);
  assert.equal(model.message.peek(), "Hi");
  assert.equal(model.sent.peek(), false);
});

test("an unknown failure shows its message", async () => {
  const { model } = setup({ sendFeedback: failing(500) });
  model.message.update("Hi");
  await model.send();
  assert.match(model.error.peek(), /could not be sent\. nope/);
});

test("closing keeps an unsent message; sending again starts with the form", async () => {
  const { model } = setup();
  model.show();
  model.message.update("Draft");
  model.close();
  model.show();
  assert.equal(model.message.peek(), "Draft");
  await model.send();
  model.close();
  model.show();
  assert.equal(model.sent.peek(), false);
});

test("an answer after closing does not show up in the next form", async () => {
  let fail;
  const { model } = setup({ sendFeedback: () => new Promise((_, reject) => (fail = reject)) });
  model.show();
  model.message.update("Hi");
  const sending = model.send();
  model.close();
  model.show();
  fail(new Error("late"));
  await sending;
  assert.equal(model.error.peek(), null);
  assert.equal(model.busy.peek(), false);
});

test("clear closes the form and forgets everything", () => {
  const { model } = setup();
  model.show();
  model.type.update("FEATURE");
  model.message.update("Hi");
  model.clear();
  assert.equal(model.open.peek(), false);
  assert.equal(model.type.peek(), "BUG");
  assert.equal(model.message.peek(), "");
});
