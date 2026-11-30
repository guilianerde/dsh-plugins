/**
 * Advisory loop-warning thresholds and their pure predicates.
 *
 * Every counter is advisory: nothing here refuses a tool call or ends a turn.
 * A reminder changes what the model reads; the loop keeps running exactly as it
 * would without this plugin.
 */

/** Default thresholds, used when a field is omitted from the patch. */
export const DEFAULTS = Object.freeze({
  warnStepLimit: 40,
  warnToolCallLimit: 60,
  warnToolFailureLimit: 6,
  maxWarningsPerTurn: 3,
});

/**
 * Validate one configured threshold.
 * @param {string} field configured field name, used in the diagnostic.
 * @param {unknown} value the supplied or defaulted number.
 * @returns {number} the validated threshold.
 * @throws {TypeError} when the value is not a non-negative safe integer.
 */
function threshold(field, value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(
      `dsh-loop-budget: "${field}" must be a non-negative safe integer, received ${String(value)}`,
    );
  }
  return value;
}

/**
 * Resolve the thresholds this plugin reads. A field the patch omits takes the
 * documented default, so an empty config behaves like the shipped row.
 * @param {Record<string, unknown>} [config] raw plugin config.
 * @returns {{steps: number, toolCalls: number, toolFailures: number, maxWarningsPerTurn: number}}
 * @throws {TypeError} on a non-integer threshold.
 */
export function resolveLimits(config = {}) {
  return {
    steps: threshold('warnStepLimit', config.warnStepLimit ?? DEFAULTS.warnStepLimit),
    toolCalls: threshold('warnToolCallLimit', config.warnToolCallLimit ?? DEFAULTS.warnToolCallLimit),
    toolFailures: threshold('warnToolFailureLimit', config.warnToolFailureLimit ?? DEFAULTS.warnToolFailureLimit),
    maxWarningsPerTurn: threshold('maxWarningsPerTurn', config.maxWarningsPerTurn ?? DEFAULTS.maxWarningsPerTurn),
  };
}

/**
 * Whether the step counter reached its reminder threshold.
 * @param {number} enteringStep the step number about to open.
 * @param {ReturnType<typeof resolveLimits>} limits resolved thresholds.
 * @returns {boolean} whether a step reminder is due.
 */
export function stepWarning(enteringStep, limits) {
  return limits.steps > 0 && enteringStep >= limits.steps;
}

/**
 * Whether the tool-call counter reached its reminder threshold.
 * @param {number} attempted model-direct calls the turn made, including this one.
 * @param {ReturnType<typeof resolveLimits>} limits resolved thresholds.
 * @returns {boolean} whether a tool-call reminder is due.
 */
export function toolCallWarning(attempted, limits) {
  return limits.toolCalls > 0 && attempted >= limits.toolCalls;
}

/**
 * Whether one tool name's consecutive-failure streak reached its threshold.
 * @param {number} consecutive failures since that name last succeeded.
 * @param {ReturnType<typeof resolveLimits>} limits resolved thresholds.
 * @returns {boolean} whether a failure reminder is due.
 */
export function toolFailureWarning(consecutive, limits) {
  return limits.toolFailures > 0 && consecutive >= limits.toolFailures;
}
