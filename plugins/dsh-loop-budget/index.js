/**
 * Advisory loop warnings: step, tool-call, and consecutive-failure thresholds
 * that inject one model-visible reminder each and never refuse a call or end a
 * turn.
 *
 * The counters are process-local loop telemetry, not conversation content: a
 * newer turn starts from zero instead of inheriting the previous turn's
 * position. A turn ends when the model stops calling tools, when a tool
 * concludes it, or when the user cancels; no count here ends one.
 */

import { randomUUID } from 'node:crypto';
import {
  resolveLimits,
  stepWarning,
  toolCallWarning,
  toolFailureWarning,
} from './budget.js';

export const name = 'loop-budget';
export const inject = ['tools', 'agents'];

/** The producer label stamped on every reminder this plugin injects. */
const SOURCE_KIND = 'loop-budget';

/**
 * Render one counter line for a reminder.
 * @param {string} label counter name as the model should read it.
 * @param {number} observed the counter's current value.
 * @param {number} limit the threshold that value crossed.
 * @returns {string} the single line.
 */
function line(label, observed, limit) {
  return `${label}: ${observed} (threshold ${limit})`;
}

/**
 * Build the reminder prose that names the crossing counter and the next action.
 * @param {string[]} lines counters that reached their reminder threshold.
 * @param {string} consequence what this crossing asks the model to stop doing.
 * @returns {string} the model-visible reminder text.
 */
function reminderText(lines, consequence) {
  return '<system-reminder>\n'
    + 'Loop warning: this turn is spending more than a task of this size usually needs.\n'
    + `${lines.join('\n')}\n${consequence}\n`
    + 'Do not keep calling tools reflexively. Use what you already gathered to take a different '
    + 'next step. If the goal is unreachable or the scope is unclear, say so and hand control '
    + 'back to the user.\n'
    + '</system-reminder>';
}

/**
 * Build one admitted user-role reminder message.
 * @param {string} text the reminder body.
 * @param {string} summary one-line account shown without expanding the row.
 * @returns {object} the message the loop admits into the step.
 */
function reminder(text, summary) {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind: SOURCE_KIND, form: 'notice', summary },
  };
}

/**
 * Whether this execution is a model-direct call the counters observe. A nested
 * call inside one program execution belongs to that single direct attempt.
 * @param {object} exec the execution the pipeline is processing.
 * @returns {boolean} whether the counters observe this call.
 */
function counted(exec) {
  return exec.agent !== undefined && exec.parent === undefined;
}

/**
 * Inject one reminder unless this turn already spent its allowance. A crossing
 * past the cap is logged and not injected, so a turn that trips every threshold
 * cannot flood the next request with notices.
 * @param {object} ctx plugin context, used for the diagnostic log.
 * @param {object} budget the turn's counters.
 * @param {object} limits resolved thresholds, including the per-turn cap.
 * @param {string} tier stable tier identity, so the same crossing is announced once.
 * @param {string} text the reminder body.
 * @param {string} summary one-line account shown without expanding the row.
 * @returns {object|undefined} the message to inject, or undefined when nothing is injected.
 */
function admit(ctx, budget, limits, tier, text, summary) {
  if (budget.announced.has(tier)) return undefined;
  budget.announced.add(tier);
  if (budget.warningsInjected >= limits.maxWarningsPerTurn) {
    ctx.logger.info(`loop-budget: ${tier} reached past the per-turn warning cap; not injected`);
    return undefined;
  }
  budget.warningsInjected += 1;
  return reminder(text, summary);
}

/**
 * Install the advisory warning listeners.
 * @param {object} ctx plugin context; listeners are scoped to it and disposed with it.
 * @param {object} [config] patch configuration; thresholds are validated fail-loud here.
 * @returns {void}
 */
export function apply(ctx, config = {}) {
  const limits = resolveLimits(config);
  /** @type {WeakMap<object, object>} */
  const budgets = new WeakMap();

  /**
   * Read this Agent's counters for one turn, replacing them when the Agent
   * moved to a different turn number.
   * @param {object} agent the driving Agent.
   * @param {number} turn the turn asking for its counters.
   * @returns {object} the counters for that turn.
   */
  const budgetFor = (agent, turn) => {
    const existing = budgets.get(agent);
    if (existing !== undefined && existing.turn === turn) return existing;
    const fresh = {
      turn,
      steps: 0,
      calls: 0,
      failures: new Map(),
      warningsInjected: 0,
      announced: new Set(),
    };
    budgets.set(agent, fresh);
    return fresh;
  };

  /** The turn the Agent currently has open, as the loop recorded it. */
  const openTurnOf = (agent) => ctx.agents.turnBoundaryOf(agent.session).lastTurn;

  ctx.on('agent/pre-step', async ({ agent, turn, step }, next) => {
    const decision = await next();
    // A later listener's rejection owns the step, and the loop ends the turn as
    // blocked; a reminder there would be read by a request that never runs.
    if (decision.kind === 'reject') return decision;
    const budget = budgetFor(agent, turn);
    budget.steps = step;
    if (!stepWarning(step, limits)) return decision;
    const notice = admit(
      ctx,
      budget,
      limits,
      'steps',
      reminderText(
        [line('steps opened in this turn', step, limits.steps)],
        'Stop expanding the investigation and do not re-verify a fact that is already established.',
      ),
      `step warning ${step}/${limits.steps}`,
    );
    if (notice === undefined) return decision;
    return { ...decision, messages: [...decision.messages, notice] };
  });

  // Every model-direct attempt counts here. It counts even when a later listener
  // refuses the call: the model retrying a refused call is still spending steps.
  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!counted(exec) || exec.agent === undefined) return next();
    const budget = budgetFor(exec.agent, openTurnOf(exec.agent));
    budget.calls += 1;
    return next();
  });

  // Post-execute is where a reminder can still reach the next request: the
  // crossing call has returned its result, so a pre-execute notice for a call
  // count would arrive one step late.
  ctx.on('tools/post-execute', async (exec, result, next) => {
    const decision = await next();
    if (!counted(exec) || exec.agent === undefined) return decision;
    const budget = budgetFor(exec.agent, openTurnOf(exec.agent));
    const contexts = [];
    if (toolCallWarning(budget.calls, limits)) {
      const notice = admit(
        ctx,
        budget,
        limits,
        'calls',
        reminderText(
          [line('tool calls attempted in this turn', budget.calls, limits.toolCalls)],
          'Use the results you already have to choose a different next step.',
        ),
        `call warning ${budget.calls}/${limits.toolCalls}`,
      );
      if (notice !== undefined) contexts.push(notice);
    }
    if (result.isError) {
      const streak = (budget.failures.get(exec.name) ?? 0) + 1;
      budget.failures.set(exec.name, streak);
      if (toolFailureWarning(streak, limits)) {
        const notice = admit(
          ctx,
          budget,
          limits,
          `failures:${exec.name}`,
          reminderText(
            [line(`consecutive ${exec.name} failures`, streak, limits.toolFailures)],
            `${exec.name} keeps failing. Use a different tool or a different approach.`,
          ),
          `${exec.name} failures ${streak}/${limits.toolFailures}`,
        );
        if (notice !== undefined) contexts.push(notice);
      }
    } else {
      budget.failures.delete(exec.name);
    }
    if (contexts.length === 0) return decision;
    return { ...decision, additionalContexts: [...contexts, ...(decision.additionalContexts ?? [])] };
  });
}
