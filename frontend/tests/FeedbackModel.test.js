import { test } from "node:test";
import assert from "node:assert/strict";
import { createFeedbackModel } from "../models/FeedbackModel.js";

function setup({ loggedIn = false, sendFeedback } = {}) {
  const calls = [];
  const service = {
    sendFeedback: async (feedback) => {
      calls.push(feedback);
      return sendFeedback?.();
    },
  };
  return { calls, model: createFeedbackModel(service, () => loggedIn) };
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

test("a visitor sends type, trimmed message and contact, then sees the thank you", async () => {
  const { model, calls } = setup();
  model.show();
  model.type.update("FEATURE");
  model.message.update(" Dark mode ");
  model.contact.update(" me@example.com ");
  await model.send();
  assert.deepEqual(calls, [{ type: "FEATURE", message: "Dark mode", contact: "me@example.com" }]);
  assert.equal(model.sent.peek(), true);
  assert.equal(model.busy.peek(), false);
  assert.equal(model.message.peek(), "");
});

test("an empty contact is sent as null", async () => {
  const { model, calls } = setup();
  model.message.update("Hi");
  await model.send();
  assert.equal(calls[0].contact, null);
});

test("a logged in user is not asked for a contact", async () => {
  const { model, calls } = setup({ loggedIn: true });
  assert.equal(model.asksContact(), false);
  model.message.update("Hi");
  model.contact.update("left over");
  await model.send();
  assert.equal(calls[0].contact, null);
});

test("a failure keeps the message and explains itself", async () => {
  const { model } = setup({ sendFeedback: failing(429) });
  model.message.update("Hi");
  await model.send();
  assert.match(model.error.peek(), /Wait a minute/);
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
  model.contact.update("me");
  model.clear();
  assert.equal(model.open.peek(), false);
  assert.equal(model.type.peek(), "BUG");
  assert.equal(model.message.peek(), "");
  assert.equal(model.contact.peek(), "");
});
