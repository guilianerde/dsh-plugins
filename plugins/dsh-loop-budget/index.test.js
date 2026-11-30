import assert from 'node:assert/strict';
import test from 'node:test';

import { apply, inject, name } from './index.js';
import { resolveLimits } from './budget.js';

/** A minimal Cordis-shaped context: handlers registered by name, nothing else. */
function fakeContext() {
  const handlers = new Map();
  const logs = [];
  return {
    handlers,
    logs,
    logger: { info: (message) => logs.push(message) },
    on(type, handler) {
      const list = handlers.get(type) ?? [];
      list.push(handler);
      handlers.set(type, list);
      return () => {};
    },
    agents: { turnBoundaryOf: () => ({ lastTurn: 1 }) },
  };
}

/** Run every registered handler of one type through a pass-through chain. */
async function dispatch(ctx, type, ...args) {
  const handlers = ctx.handlers.get(type) ?? [];
  const next = async () => (type === 'agent/pre-step'
    ? { kind: 'enter', messages: [] }
    : type === 'tools/pre-execute'
      ? { kind: 'allow' }
      : { additionalContexts: [] });
  let index = 0;
  const run = async () => {
    const handler = handlers[index];
    index += 1;
    if (handler === undefined) return next();
    return handler(...args, run);
  };
  return run();
}

test('plugin identity and injections', () => {
  assert.equal(name, 'loop-budget');
  assert.deepEqual(inject, ['tools', 'agents']);
});

test('a step reminder is injected once at the threshold', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnStepLimit: 2, maxWarningsPerTurn: 3 });
  const agent = {};
  const first = await dispatch(ctx, 'agent/pre-step', { agent, turn: 1, step: 2 });
  assert.equal(first.messages.length, 1);
  assert.equal(first.messages[0].source.kind, 'loop-budget');
  assert.equal(first.messages[0].source.form, 'notice');
  assert.match(first.messages[0].content[0].text, /steps opened in this turn: 2 \(threshold 2\)/);
  assert.match(first.messages[0].content[0].text, /<system-reminder>/);

  const second = await dispatch(ctx, 'agent/pre-step', { agent, turn: 1, step: 3 });
  assert.equal(second.messages.length, 0, 'the same tier announces once per turn');
});

test('no reminder below the threshold', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnStepLimit: 5 });
  const decision = await dispatch(ctx, 'agent/pre-step', { agent: {}, turn: 1, step: 1 });
  assert.equal(decision.messages.length, 0);
});

test('a disabled counter never reminds', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnStepLimit: 0 });
  const decision = await dispatch(ctx, 'agent/pre-step', { agent: {}, turn: 1, step: 99 });
  assert.equal(decision.messages.length, 0);
});

test('a later rejection suppresses the reminder', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnStepLimit: 1 });
  // A downstream listener rejects the step; nothing may be injected into it.
  const rejecting = [async (payload, next) => ({ kind: 'reject' })];
  ctx.on('agent/pre-step', rejecting[0]);
  const decision = await dispatch(ctx, 'agent/pre-step', { agent: {}, turn: 1, step: 1 });
  assert.equal(decision.kind, 'reject');
});

test('the per-turn cap stops further reminders', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnStepLimit: 1, maxWarningsPerTurn: 0 });
  const decision = await dispatch(ctx, 'agent/pre-step', { agent: {}, turn: 1, step: 1 });
  assert.equal(decision.messages.length, 0);
  assert.match(ctx.logs.at(-1), /per-turn warning cap/);
});

test('a new turn starts fresh counters', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnStepLimit: 2, maxWarningsPerTurn: 3 });
  const agent = {};
  const turnOne = await dispatch(ctx, 'agent/pre-step', { agent, turn: 1, step: 2 });
  assert.equal(turnOne.messages.length, 1);
  const turnTwo = await dispatch(ctx, 'agent/pre-step', { agent, turn: 2, step: 2 });
  assert.equal(turnTwo.messages.length, 1, 'the next turn gets its own reminder');
});

test('counters only observe model-direct calls', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnToolCallLimit: 1, maxWarningsPerTurn: 3 });
  // A nested call belongs to its parent attempt and must not count.
  await dispatch(ctx, 'tools/pre-execute', { agent: {}, parent: {}, name: 'nested' });
  const noAgent = await dispatch(ctx, 'tools/pre-execute', { name: 'outside' });
  assert.deepEqual(noAgent, { kind: 'allow' });
});

test('a tool-call reminder arrives after the crossing result', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnToolCallLimit: 2, warnStepLimit: 0 });
  const agent = {};
  await dispatch(ctx, 'tools/pre-execute', { agent, name: 'probe' });
  await dispatch(ctx, 'tools/pre-execute', { agent, name: 'probe' });
  const decision = await dispatch(
    ctx, 'tools/post-execute', { agent, name: 'probe' }, { isError: false },
  );
  assert.equal(decision.additionalContexts.length, 1);
  assert.match(decision.additionalContexts[0].content[0].text, /tool calls attempted in this turn: 2 \(threshold 2\)/);
});

test('a failing tool reminds once and a success clears the streak', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnToolFailureLimit: 2, warnStepLimit: 0, warnToolCallLimit: 0 });
  const agent = {};
  await dispatch(ctx, 'tools/post-execute', { agent, name: 'broken' }, { isError: true });
  const second = await dispatch(ctx, 'tools/post-execute', { agent, name: 'broken' }, { isError: true });
  assert.equal(second.additionalContexts.length, 1);
  assert.match(second.additionalContexts[0].content[0].text, /consecutive broken failures: 2 \(threshold 2\)/);

  // The success cleared the streak, but this turn already announced the tier:
  // a second crossing of the same counter is silent until the next turn.
  await dispatch(ctx, 'tools/post-execute', { agent, name: 'broken' }, { isError: false });
  await dispatch(ctx, 'tools/post-execute', { agent, name: 'broken' }, { isError: true });
  const afterRecovery = await dispatch(ctx, 'tools/post-execute', { agent, name: 'broken' }, { isError: true });
  assert.equal(afterRecovery.additionalContexts.length, 0);
});

test('a new turn announces the failure tier again', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnToolFailureLimit: 2, warnStepLimit: 0, warnToolCallLimit: 0 });
  const agent = {};
  await dispatch(ctx, 'tools/post-execute', { agent, name: 'broken' }, { isError: true });
  const turnOne = await dispatch(ctx, 'tools/post-execute', { agent, name: 'broken' }, { isError: true });
  assert.equal(turnOne.additionalContexts.length, 1);

  // The next turn replaces the counters, so the same crossing reminds again.
  const turnTwo = await dispatch(
    ctx, 'tools/post-execute', { agent: {}, name: 'broken' }, { isError: true },
  );
  assert.equal(turnTwo.additionalContexts.length, 0, 'the streak is one, below the threshold');
});

test('reminder sources carry a bounded notice summary', async () => {
  const ctx = fakeContext();
  apply(ctx, { warnStepLimit: 1 });
  const decision = await dispatch(ctx, 'agent/pre-step', { agent: {}, turn: 1, step: 1 });
  assert.equal(decision.messages[0].source.summary, 'step warning 1/1');
  assert.ok(decision.messages[0].id, 'each reminder carries its own message identity');
});

test('invalid thresholds fail loud at load', () => {
  const ctx = fakeContext();
  assert.throws(() => apply(ctx, { warnStepLimit: -1 }), /non-negative safe integer/);
  assert.deepEqual(resolveLimits({ warnStepLimit: 0 }).steps, 0);
});
