import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULTS,
  resolveLimits,
  stepWarning,
  toolCallWarning,
  toolFailureWarning,
} from './budget.js';

test('resolves the documented defaults', () => {
  assert.deepEqual(resolveLimits({}), {
    steps: 40,
    toolCalls: 60,
    toolFailures: 6,
    maxWarningsPerTurn: 3,
  });
  assert.deepEqual(DEFAULTS, {
    warnStepLimit: 40,
    warnToolCallLimit: 60,
    warnToolFailureLimit: 6,
    maxWarningsPerTurn: 3,
  });
});

test('warns at the threshold and not one below it', () => {
  const limits = resolveLimits({});
  assert.equal(stepWarning(39, limits), false);
  assert.equal(stepWarning(40, limits), true);
  assert.equal(toolCallWarning(59, limits), false);
  assert.equal(toolCallWarning(60, limits), true);
  assert.equal(toolFailureWarning(5, limits), false);
  assert.equal(toolFailureWarning(6, limits), true);
});

test('treats a zero threshold as a disabled counter', () => {
  const off = resolveLimits({ warnStepLimit: 0, warnToolCallLimit: 0, warnToolFailureLimit: 0 });
  assert.equal(stepWarning(1_000, off), false);
  assert.equal(toolCallWarning(1_000, off), false);
  assert.equal(toolFailureWarning(1_000, off), false);
});

test('rejects a threshold that is not a non-negative safe integer', () => {
  assert.throws(() => resolveLimits({ warnStepLimit: -1 }), /non-negative safe integer/);
  assert.throws(() => resolveLimits({ warnToolCallLimit: 2.5 }), /non-negative safe integer/);
  assert.throws(() => resolveLimits({ warnToolFailureLimit: NaN }), /non-negative safe integer/);
  assert.throws(() => resolveLimits({ maxWarningsPerTurn: -3 }), /non-negative safe integer/);
});
