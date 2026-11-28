import { deepClone } from '../utilities/dom.js';
import { deepEqual } from '../utilities/format.js';

/**
 * Pure deterministic builder for immutable algorithm execution Step[] traces.
 * Auto-snapshots state/variables, auto-computes changedVars, and enforces step safety bounds.
 *
 * @param {object} [options]
 * @param {number} [options.maxSteps=2500]
 * @param {string} [options.idPrefix='step']
 */
export function createTraceBuilder(options = {}) {
  const maxSteps = Math.max(1, Math.floor(options.maxSteps ?? 2500));
  const idPrefix = options.idPrefix || 'step';

  /** @type {any[]} */
  const steps = [];
  let prevVars = null;
  let meta = {};

  /**
   * Record an immutable algorithm execution step.
   * @param {object} input
   * @param {string} [input.id]
   * @param {string} [input.phase='inspect']
   * @param {string} input.operation
   * @param {string} [input.title]
   * @param {{ what: string, why?: string, next?: string } | string} input.explanation
   * @param {number | number[] | null} [input.codeLine=null]
   * @param {Record<string, unknown>} [input.variables={}]
   * @param {string[]} [input.changedVars]
   * @param {Record<string, string>} [input.highlights={}]
   * @param {Array<{ name: string, target: number | string, label?: string, tone?: string, position?: 'above' | 'below' }>} [input.pointers=[]]
   * @param {unknown} input.state
   * @param {{ type?: string, durationMs?: number, payload?: Record<string, unknown> }} [input.transition]
   * @param {Record<string, number>} [input.metrics]
   */
  function step(input) {
    if (steps.length >= maxSteps) {
      throw new RangeError(`TraceBuilder exceeded maxSteps limit of ${maxSteps}.`);
    }
    if (!input || typeof input !== 'object') {
      throw new TypeError('TraceBuilder.step requires a step payload object.');
    }
    if (!input.operation || typeof input.operation !== 'string') {
      throw new TypeError('TraceBuilder.step requires a non-empty "operation" string.');
    }

    const explanation = typeof input.explanation === 'string'
      ? { what: input.explanation, why: '', next: '' }
      : {
          what: String(input.explanation?.what || ''),
          why: String(input.explanation?.why || ''),
          next: input.explanation?.next ? String(input.explanation.next) : ''
        };

    if (!explanation.what) {
      throw new TypeError('TraceBuilder.step requires explanation.what to describe what is happening.');
    }

    const index = steps.length;
    const variables = deepClone(input.variables || {});
    let changedVars;
    if (Array.isArray(input.changedVars)) {
      changedVars = [...input.changedVars];
    } else if (prevVars === null) {
      // Initial step establishes baseline values without highlighting every chip as mutated.
      changedVars = [];
    } else {
      changedVars = [];
      const keys = new Set([...Object.keys(prevVars), ...Object.keys(variables)]);
      for (const k of keys) {
        if (!Object.prototype.hasOwnProperty.call(prevVars, k) || !deepEqual(prevVars[k], variables[k])) {
          changedVars.push(k);
        }
      }
    }

    const record = Object.freeze({
      index,
      id: input.id || `${idPrefix}-${index}`,
      phase: input.phase || 'inspect',
      operation: input.operation,
      title: input.title || input.operation,
      explanation: Object.freeze(explanation),
      codeLine: input.codeLine ?? null,
      variables: Object.freeze(variables),
      changedVars: Object.freeze(changedVars),
      highlights: Object.freeze(deepClone(input.highlights || {})),
      pointers: Object.freeze(deepClone(input.pointers || [])),
      state: deepClone(input.state),
      transition: Object.freeze(deepClone(input.transition || { type: 'none', durationMs: 300 })),
      metrics: input.metrics ? Object.freeze(deepClone(input.metrics)) : undefined,
      summary: input.summary ? String(input.summary) : undefined,
      summaryTone: input.summaryTone ? String(input.summaryTone) : undefined,
      codeAnnotations: input.codeAnnotations ? Object.freeze(deepClone(input.codeAnnotations)) : undefined
    });

    prevVars = variables;
    steps.push(record);
    return record;
  }

  function setMeta(nextMeta) {
    meta = { ...meta, ...deepClone(nextMeta) };
  }

  function build(extra = {}) {
    return {
      ok: true,
      steps: Object.freeze(steps.slice()),
      meta: { ...meta, totalSteps: steps.length },
      ...extra
    };
  }

  return {
    step,
    setMeta,
    build,
    count: () => steps.length
  };
}
