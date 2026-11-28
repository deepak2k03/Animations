import { createTraceBuilder } from '../../../../shared/educational/trace-builder.js';
import { fail, ok, parseNumberArray, parseSingleNumber } from '../../../../shared/input/validators.js';

export const CODE_LINES = [
  'function binarySearch(arr, target) {',
  '  let low = 0, high = arr.length - 1;',
  '  while (low <= high) {',
  '    const mid = low + Math.floor((high - low) / 2);',
  '    if (arr[mid] === target) {',
  '      return mid;',
  '    } else if (arr[mid] < target) {',
  '      low = mid + 1;',
  '    } else {',
  '      high = mid - 1;',
  '    }',
  '  }',
  '  return -1;',
  '}'
];

export const CODE_LANGUAGES = {
  javascript: {
    label: 'JS',
    lines: CODE_LINES
  },
  python: {
    label: 'Python',
    lines: [
      'def binary_search(arr, target):',
      '  low, high = 0, len(arr) - 1',
      '  while low <= high:',
      '    mid = low + (high - low) // 2',
      '    if arr[mid] == target:',
      '      return mid',
      '    elif arr[mid] < target:',
      '      low = mid + 1',
      '    else:',
      '      high = mid - 1',
      '  return -1'
    ],
    lineMap: { 13: 11 }
  },
  cpp: {
    label: 'C++',
    lines: [
      'int binarySearch(const vector<int>& arr, int target) {',
      '  int low = 0, high = (int)arr.size() - 1;',
      '  while (low <= high) {',
      '    int mid = low + (high - low) / 2;',
      '    if (arr[mid] == target) {',
      '      return mid;',
      '    } else if (arr[mid] < target) {',
      '      low = mid + 1;',
      '    } else {',
      '      high = mid - 1;',
      '    }',
      '  }',
      '  return -1;',
      '}'
    ]
  },
  java: {
    label: 'Java',
    lines: [
      'public static int binarySearch(int[] arr, int target) {',
      '  int low = 0, high = arr.length - 1;',
      '  while (low <= high) {',
      '    int mid = low + (high - low) / 2;',
      '    if (arr[mid] == target) {',
      '      return mid;',
      '    } else if (arr[mid] < target) {',
      '      low = mid + 1;',
      '    } else {',
      '      high = mid - 1;',
      '    }',
      '  }',
      '  return -1;',
      '}'
    ]
  }
};

function makeBoundLanguages(op, fnJs, fnPy) {
  return {
    javascript: {
      label: 'JS',
      lines: [
        `function ${fnJs}(arr, target) {`,
        '  let low = 0, high = arr.length - 1, ans = arr.length;',
        '  while (low <= high) {',
        '    const mid = low + Math.floor((high - low) / 2);',
        `    if (arr[mid] ${op} target) {`,
        '      ans = mid;',
        '      high = mid - 1;',
        '    } else {',
        '      low = mid + 1;',
        '    }',
        '  }',
        '  return ans;',
        '}'
      ]
    },
    python: {
      label: 'Python',
      lines: [
        `def ${fnPy}(arr, target):`,
        '  low, high, ans = 0, len(arr) - 1, len(arr)',
        '  while low <= high:',
        '    mid = low + (high - low) // 2',
        `    if arr[mid] ${op} target:`,
        '      ans = mid',
        '      high = mid - 1',
        '    else:',
        '      low = mid + 1',
        '  return ans'
      ],
      lineMap: { 12: 10 }
    },
    cpp: {
      label: 'C++',
      lines: [
        `int ${fnJs}(const vector<int>& arr, int target) {`,
        '  int low = 0, high = (int)arr.size() - 1, ans = (int)arr.size();',
        '  while (low <= high) {',
        '    int mid = low + (high - low) / 2;',
        `    if (arr[mid] ${op} target) {`,
        '      ans = mid;',
        '      high = mid - 1;',
        '    } else {',
        '      low = mid + 1;',
        '    }',
        '  }',
        '  return ans;',
        '}'
      ]
    },
    java: {
      label: 'Java',
      lines: [
        `public static int ${fnJs}(int[] arr, int target) {`,
        '  int low = 0, high = arr.length - 1, ans = arr.length;',
        '  while (low <= high) {',
        '    int mid = low + (high - low) / 2;',
        `    if (arr[mid] ${op} target) {`,
        '      ans = mid;',
        '      high = mid - 1;',
        '    } else {',
        '      low = mid + 1;',
        '    }',
        '  }',
        '  return ans;',
        '}'
      ]
    }
  };
}

export const VARIANTS = {
  classic: {
    id: 'classic',
    label: 'Classic',
    title: 'Iterative Binary Search',
    languages: CODE_LANGUAGES
  },
  lower_bound: {
    id: 'lower_bound',
    label: 'Lower Bound',
    title: 'Lower Bound (First >= Target)',
    languages: makeBoundLanguages('>=', 'lowerBound', 'lower_bound')
  },
  upper_bound: {
    id: 'upper_bound',
    label: 'Upper Bound',
    title: 'Upper Bound (First > Target)',
    languages: makeBoundLanguages('>', 'upperBound', 'upper_bound')
  }
};

/**
 * Validate raw custom input for iterative Binary Search.
 * Accepts "[]" for intentional empty array edge cases while rejecting blank whitespace.
 *
 * @param {{ array?: string | number[], target?: string | number }} raw
 */
export function validateInput(raw) {
  const rawArr = raw?.array;
  if (typeof rawArr === 'string' && rawArr.trim() === '') {
    return fail('Enter ascending numbers (e.g. 2, 5, 8, 12) or [] for an empty array.', 'array');
  }

  const arrRes = parseNumberArray(rawArr ?? '', {
    allowEmpty: true,
    minLength: 0,
    maxLength: 20,
    minValue: -9999,
    maxValue: 9999,
    requireSorted: 'asc',
    field: 'array'
  });
  if (!arrRes.ok) return arrRes;

  const targetRes = parseSingleNumber(raw?.target ?? '', {
    label: 'Target',
    field: 'target',
    min: -9999,
    max: 9999
  });
  if (!targetRes.ok) return targetRes;

  return ok({
    items: arrRes.value,
    target: targetRes.value
  });
}

function buildHighlights(length, low, high, overrides = {}) {
  const map = {};
  for (let i = 0; i < length; i += 1) {
    if (i < low || i > high) {
      map[`item-${i}`] = 'muted';
    }
  }
  for (const [idx, state] of Object.entries(overrides)) {
    map[`item-${idx}`] = state;
  }
  return map;
}

function buildPointers(length, low, high, mid = null, opts = {}) {
  if (length === 0) return [];
  const options = typeof opts === 'string' ? { midTone: opts } : (opts || {});
  const midTone = options.midTone || 'target';
  const boundsTone = options.boundsTone || (low > high ? 'mutate' : 'active');
  const ans = options.ans ?? null;

  const pointers = [];
  if (low >= 0 && low <= length) {
    pointers.push({ name: 'low', target: low, label: 'low', tone: boundsTone, position: 'above' });
  }
  if (high >= -1 && high < length) {
    pointers.push({ name: 'high', target: high, label: 'high', tone: boundsTone, position: 'above' });
  }
  if (mid !== null && mid >= 0 && mid < length) {
    pointers.push({ name: 'mid', target: mid, label: 'mid', tone: midTone, position: 'below' });
  }
  if (ans !== null && ans >= 0 && ans <= length) {
    pointers.push({ name: 'ans', target: ans, label: 'ans', tone: 'done', position: 'below' });
  }
  return pointers;
}

/**
 * Pure deterministic trace generator for iterative Binary Search variants
 * ('classic', 'lower_bound', and 'upper_bound').
 *
 * @param {{ items: number[], target: number }} validated
 * @param {{ variant?: 'classic' | 'lower_bound' | 'upper_bound' }} [options]
 */
export function generateTrace(validated, options = {}) {
  const variant = options?.variant === 'lower_bound' || options?.variant === 'upper_bound'
    ? options.variant
    : 'classic';

  if (variant !== 'classic') {
    return generateBoundTrace(validated, variant);
  }

  const values = validated.items;
  const target = validated.target;
  const n = values.length;
  const items = values.map((value, idx) => ({ id: `item-${idx}`, value }));

  const trace = createTraceBuilder({ maxSteps: 500, idPrefix: 'bs' });
  trace.setMeta({ arrayLength: n, target, variant: 'classic' });

  let low = 0;
  let high = n - 1;
  let comparisons = 0;
  let foundIndex = -1;

  trace.step({
    phase: 'init',
    operation: 'INIT',
    title: n === 0 ? 'Empty input' : `Range [0 .. ${high}]`,
    codeLine: 2,
    codeAnnotations: { 2: `low = 0, high = ${high}` },
    variables: { low, high, mid: null, target },
    highlights: buildHighlights(n, low, high),
    pointers: buildPointers(n, low, high, null),
    metrics: { comparisons, remaining: Math.max(0, high - low + 1) },
    state: {
      items,
      target,
      low,
      high,
      mid: null,
      callout: n === 0
        ? 'Empty array — no search window to inspect.'
        : `Ready to search ${n} sorted elements for ${target}.`,
      calloutTone: 'info'
    },
    explanation: {
      what: n === 0
        ? `Empty array sets low = 0 and high = -1.`
        : `Span the full sorted range from index 0 to ${high}.`,
      why: 'Every candidate position for target lies inside [low .. high].',
      next: n === 0
        ? 'Loop guard fails immediately.'
        : 'Pick the middle element to split the range in half.'
    },
    transition: { type: 'none', durationMs: 0 }
  });

  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    const midVal = values[mid];
    const remaining = high - low + 1;

    trace.step({
      phase: 'inspect',
      operation: 'COMPUTE_MID',
      title: `Index ${mid}`,
      codeLine: 4,
      codeAnnotations: { 4: `mid = ${mid}` },
      variables: { low, high, mid, 'arr[mid]': midVal, target },
      highlights: buildHighlights(n, low, high, { [mid]: 'target' }),
      pointers: buildPointers(n, low, high, mid, 'target'),
      metrics: { comparisons, remaining },
      state: {
        items,
        target,
        low,
        high,
        mid,
        callout: `Midpoint of [${low} .. ${high}] is index ${mid} (${midVal}).`,
        calloutTone: 'info'
      },
      explanation: {
        what: `Inspect midpoint index ${mid} (value ${midVal}).`,
        why: 'Checking the center lets one comparison eliminate half the window.',
        next: `Compare ${midVal} against target ${target}.`
      },
      transition: { type: 'focus', durationMs: 500 }
    });

    comparisons += 1;

    trace.step({
      phase: 'compare',
      operation: 'COMPARE',
      title: `${midVal} vs ${target}`,
      codeLine: 5,
      codeAnnotations: {
        5: midVal === target
          ? `${midVal} === ${target}`
          : `${midVal} !== ${target}`
      },
      variables: { low, high, mid, 'arr[mid]': midVal, target },
      highlights: buildHighlights(n, low, high, { [mid]: 'compare' }),
      pointers: buildPointers(n, low, high, mid, 'compare'),
      metrics: { comparisons, remaining },
      state: {
        items,
        target,
        low,
        high,
        mid,
        callout: midVal === target
          ? `arr[${mid}] (${midVal}) matches target ${target}.`
          : midVal < target
            ? `${midVal} < ${target} — target must lie to the right.`
            : `${midVal} > ${target} — target must lie to the left.`,
        calloutTone: 'compare'
      },
      explanation: {
        what: `Test arr[${mid}] (${midVal}) against ${target}.`,
        why: 'Sorted order reveals immediately which half can still hold target.',
        next: midVal === target
          ? `Match confirmed — return index ${mid}.`
          : midVal < target
            ? `Discard [${low} .. ${mid}] and advance low to ${mid + 1}.`
            : `Discard [${mid} .. ${high}] and pull high back to ${mid - 1}.`
      },
      transition: { type: 'focus', durationMs: 460 }
    });

    if (midVal === target) {
      foundIndex = mid;
      trace.step({
        phase: 'complete',
        operation: 'FOUND',
        title: `Index ${mid}`,
        codeLine: 6,
        codeAnnotations: { 6: `return ${mid}` },
        variables: { low, high, mid, result: mid, target },
        highlights: (() => {
          const allMuted = {};
          for (let i = 0; i < n; i += 1) {
            allMuted[`item-${i}`] = i === mid ? 'done' : 'muted';
          }
          return allMuted;
        })(),
        pointers: buildPointers(n, low, high, mid, 'done'),
        metrics: { comparisons, remaining },
        state: {
          items,
          target,
          low,
          high,
          mid,
          callout: `Found target ${target} at index ${mid} in ${comparisons} comparison${comparisons === 1 ? '' : 's'}.`,
          calloutTone: 'done'
        },
        explanation: {
          what: `Target ${target} found at index ${mid}.`,
          why: `Located in ${comparisons} comparison${comparisons === 1 ? '' : 's'} out of at most ⌈log₂(${n + 1})⌉.`
        },
        transition: { type: 'focus', durationMs: 520 }
      });
      break;
    }

    if (midVal < target) {
      const prevLow = low;
      low = mid + 1;
      const nextRemaining = Math.max(0, high - low + 1);
      trace.step({
        phase: 'mutate',
        operation: 'DISCARD_LEFT',
        title: `low → ${low}`,
        codeLine: [7, 8],
        codeAnnotations: {
          7: `${midVal} < ${target} → true`,
          8: `low = ${mid} + 1 = ${low}`
        },
        variables: { low, high, mid, 'arr[mid]': midVal, target },
        highlights: buildHighlights(n, low, high),
        pointers: buildPointers(n, low, high, null),
        metrics: { comparisons, remaining: nextRemaining },
        state: {
          items,
          target,
          low,
          high,
          mid: null,
          callout: `Eliminated [${prevLow} .. ${mid}] — moved low to ${low}.`,
          calloutTone: 'info'
        },
        explanation: {
          what: `Advance low to ${low}, discarding [${prevLow} .. ${mid}].`,
          why: `Every element up to ${midVal} is strictly smaller than ${target}.`,
          next: low <= high
            ? `Search narrowed range [${low} .. ${high}] (${nextRemaining} left).`
            : `low (${low}) passed high (${high}) — loop ends.`
        },
        transition: { type: 'move', durationMs: 620 }
      });
    } else {
      const prevHigh = high;
      high = mid - 1;
      const nextRemaining = Math.max(0, high - low + 1);
      trace.step({
        phase: 'mutate',
        operation: 'DISCARD_RIGHT',
        title: `high → ${high}`,
        codeLine: [9, 10],
        codeAnnotations: {
          9: `${midVal} > ${target}`,
          10: `high = ${mid} - 1 = ${high}`
        },
        variables: { low, high, mid, 'arr[mid]': midVal, target },
        highlights: buildHighlights(n, low, high),
        pointers: buildPointers(n, low, high, null),
        metrics: { comparisons, remaining: nextRemaining },
        state: {
          items,
          target,
          low,
          high,
          mid: null,
          callout: `Eliminated [${mid} .. ${prevHigh}] — moved high to ${high}.`,
          calloutTone: 'info'
        },
        explanation: {
          what: `Pull high back to ${high}, discarding [${mid} .. ${prevHigh}].`,
          why: `Every element from ${midVal} onward is strictly larger than ${target}.`,
          next: low <= high
            ? `Search narrowed range [${low} .. ${high}] (${nextRemaining} left).`
            : `low (${low}) passed high (${high}) — loop ends.`
        },
        transition: { type: 'move', durationMs: 620 }
      });
    }
  }

  if (foundIndex === -1) {
    const crossedPointers = buildPointers(n, low, high, null, { boundsTone: 'mutate' });
    trace.step({
      phase: 'inspect',
      operation: 'LOOP_EXIT',
      title: `${low} > ${high}`,
      codeLine: 3,
      codeAnnotations: { 3: `${low} <= ${high} → false` },
      variables: { low, high, target },
      highlights: buildHighlights(n, low, high),
      pointers: crossedPointers,
      metrics: { comparisons, remaining: 0 },
      state: {
        items,
        target,
        low,
        high,
        mid: null,
        callout: `Bounds crossed: low (${low}) > high (${high}).`,
        calloutTone: 'warn'
      },
      explanation: {
        what: `low (${low}) crossed past high (${high}), closing the window.`,
        why: 'When bounds cross, zero candidate indices remain.',
        next: 'Exit the loop and return -1.'
      },
      transition: { type: 'focus', durationMs: 360 }
    });

    trace.step({
      phase: 'complete',
      operation: 'NOT_FOUND',
      title: 'Return -1',
      codeLine: 13,
      codeAnnotations: { 13: 'return -1' },
      variables: { low, high, result: -1, target },
      highlights: buildHighlights(n, low, high),
      pointers: crossedPointers,
      metrics: { comparisons, remaining: 0 },
      state: {
        items,
        target,
        low,
        high,
        mid: null,
        callout: `Target ${target} not found (${comparisons} comparison${comparisons === 1 ? '' : 's'}) — returning -1.`,
        calloutTone: 'warn'
      },
      explanation: {
        what: `Target ${target} is absent — return -1.`,
        why: n === 0
          ? 'An empty array has no elements to match.'
          : `Ruled out all ${n} element${n === 1 ? '' : 's'} in ${comparisons} comparison${comparisons === 1 ? '' : 's'}.`
      },
      transition: { type: 'focus', durationMs: 280 }
    });
  }

  return trace.build({
    result: {
      found: foundIndex !== -1,
      index: foundIndex,
      comparisons
    }
  });
}

function generateBoundTrace(validated, variant) {
  const isLower = variant === 'lower_bound';
  const opStr = isLower ? '>=' : '>';
  const goalDesc = isLower ? `arr[idx] >= ${validated.target}` : `arr[idx] > ${validated.target}`;

  const values = validated.items;
  const target = validated.target;
  const n = values.length;
  const items = values.map((value, idx) => ({ id: `item-${idx}`, value }));

  const trace = createTraceBuilder({ maxSteps: 500, idPrefix: 'bs' });
  trace.setMeta({ arrayLength: n, target, variant });

  let low = 0;
  let high = n - 1;
  let ans = n;
  let comparisons = 0;

  trace.step({
    phase: 'init',
    operation: 'INIT',
    title: n === 0 ? 'Empty input' : `Range [0 .. ${high}]`,
    codeLine: 2,
    codeAnnotations: { 2: `low = 0, high = ${high}, ans = ${n}` },
    variables: { low, high, ans, mid: null, target },
    highlights: buildHighlights(n, low, high),
    pointers: buildPointers(n, low, high, null),
    metrics: { comparisons, remaining: Math.max(0, high - low + 1) },
    state: {
      items,
      target,
      low,
      high,
      ans,
      mid: null,
      variant,
      callout: n === 0
        ? `Empty array — ans defaults to 0.`
        : `Find earliest index with ${goalDesc} (default ans = ${n}).`,
      calloutTone: 'info'
    },
    explanation: {
      what: n === 0
        ? `Empty array sets low = 0, high = -1, and ans = 0.`
        : `Span [0 .. ${high}] and default ans = ${n}.`,
      why: `If no item satisfies ${goalDesc}, ans safely resolves to ${n}.`,
      next: n === 0 ? 'Loop guard fails immediately.' : 'Pick the middle element to test.'
    },
    transition: { type: 'none', durationMs: 0 }
  });

  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    const midVal = values[mid];
    const remaining = high - low + 1;
    const savedAnsPtr = ans < n ? ans : null;

    trace.step({
      phase: 'inspect',
      operation: 'COMPUTE_MID',
      title: `Index ${mid}`,
      codeLine: 4,
      codeAnnotations: { 4: `mid = ${mid}` },
      variables: { low, high, ans, mid, 'arr[mid]': midVal, target },
      highlights: buildHighlights(n, low, high, {
        ...(ans < n ? { [ans]: 'done' } : {}),
        [mid]: 'target'
      }),
      pointers: buildPointers(n, low, high, mid, { midTone: 'target', ans: savedAnsPtr }),
      metrics: { comparisons, remaining },
      state: {
        items,
        target,
        low,
        high,
        ans,
        mid,
        variant,
        callout: `Midpoint of [${low} .. ${high}] is index ${mid} (${midVal}).`,
        calloutTone: 'info'
      },
      explanation: {
        what: `Inspect midpoint index ${mid} (value ${midVal}).`,
        why: 'Testing the middle element rules out half the remaining window.',
        next: `Check whether ${midVal} ${opStr} ${target}.`
      },
      transition: { type: 'focus', durationMs: 500 }
    });

    comparisons += 1;
    const passes = isLower ? midVal >= target : midVal > target;

    trace.step({
      phase: 'compare',
      operation: 'COMPARE',
      title: `${midVal} ${opStr} ${target}`,
      codeLine: 5,
      codeAnnotations: { 5: `${midVal} ${opStr} ${target} → ${passes}` },
      variables: { low, high, ans, mid, 'arr[mid]': midVal, target },
      highlights: buildHighlights(n, low, high, {
        ...(ans < n ? { [ans]: 'done' } : {}),
        [mid]: 'compare'
      }),
      pointers: buildPointers(n, low, high, mid, { midTone: 'compare', ans: savedAnsPtr }),
      metrics: { comparisons, remaining },
      state: {
        items,
        target,
        low,
        high,
        ans,
        mid,
        variant,
        callout: `${midVal} ${opStr} ${target} is ${passes ? 'true — record candidate and look left' : 'false — look right'}.`,
        calloutTone: 'compare'
      },
      explanation: {
        what: `Test arr[${mid}] (${midVal}) ${opStr} ${target} → ${passes}.`,
        why: passes
          ? `Index ${mid} works, though an earlier match may sit to its left.`
          : `Nothing at or left of ${mid} can satisfy ${goalDesc}.`,
        next: passes
          ? `Record ans = ${mid} and pull high to ${mid - 1}.`
          : `Advance low to ${mid + 1}.`
      },
      transition: { type: 'focus', durationMs: 460 }
    });

    if (passes) {
      const prevHigh = high;
      ans = mid;
      high = mid - 1;
      const nextRemaining = Math.max(0, high - low + 1);
      trace.step({
        phase: 'mutate',
        operation: 'DISCARD_RIGHT',
        title: `ans = ${ans}, high → ${high}`,
        codeLine: [6, 7],
        codeAnnotations: {
          6: `ans = ${ans}`,
          7: `high = ${mid} - 1 = ${high}`
        },
        variables: { low, high, ans, mid, 'arr[mid]': midVal, target },
        highlights: buildHighlights(n, low, high, { [ans]: 'done' }),
        pointers: buildPointers(n, low, high, null, { ans }),
        metrics: { comparisons, remaining: nextRemaining },
        state: {
          items,
          target,
          low,
          high,
          ans,
          mid: null,
          variant,
          callout: `Saved ans = ${ans}; eliminated [${mid} .. ${prevHigh}], moved high to ${high}.`,
          calloutTone: 'info'
        },
        explanation: {
          what: `Save candidate ans = ${ans} and narrow high to ${high}.`,
          why: `With ${ans} stored, searching [${low} .. ${Math.max(low, high)}] checks for any earlier match.`,
          next: low <= high
            ? `Search left window [${low} .. ${high}] (${nextRemaining} left).`
            : `low (${low}) passed high (${high}) — loop ends.`
        },
        transition: { type: 'move', durationMs: 620 }
      });
    } else {
      const prevLow = low;
      low = mid + 1;
      const nextRemaining = Math.max(0, high - low + 1);
      trace.step({
        phase: 'mutate',
        operation: 'DISCARD_LEFT',
        title: `low → ${low}`,
        codeLine: 9,
        codeAnnotations: { 9: `low = ${mid} + 1 = ${low}` },
        variables: { low, high, ans, mid, 'arr[mid]': midVal, target },
        highlights: buildHighlights(n, low, high, ans < n ? { [ans]: 'done' } : {}),
        pointers: buildPointers(n, low, high, null, { ans: ans < n ? ans : null }),
        metrics: { comparisons, remaining: nextRemaining },
        state: {
          items,
          target,
          low,
          high,
          ans,
          mid: null,
          variant,
          callout: `Eliminated [${prevLow} .. ${mid}] — moved low to ${low}.`,
          calloutTone: 'info'
        },
        explanation: {
          what: `Advance low to ${low}, discarding [${prevLow} .. ${mid}].`,
          why: `Every element up to index ${mid} fails ${goalDesc}.`,
          next: low <= high
            ? `Search narrowed range [${low} .. ${high}] (${nextRemaining} left).`
            : `low (${low}) passed high (${high}) — loop ends.`
        },
        transition: { type: 'move', durationMs: 620 }
      });
    }
  }

  const exitPointers = n > 0
    ? buildPointers(n, low, high, null, { boundsTone: 'mutate', ans })
    : [];

  trace.step({
    phase: 'inspect',
    operation: 'LOOP_EXIT',
    title: `${low} > ${high}`,
    codeLine: 3,
    codeAnnotations: { 3: `${low} <= ${high} → false` },
    variables: { low, high, ans, target },
    highlights: buildHighlights(n, low, high, ans < n ? { [ans]: 'done' } : {}),
    pointers: exitPointers,
    metrics: { comparisons, remaining: 0 },
    state: {
      items,
      target,
      low,
      high,
      ans,
      mid: null,
      variant,
      callout: `Bounds crossed: low (${low}) > high (${high}).`,
      calloutTone: 'info'
    },
    explanation: {
      what: `low (${low}) crossed past high (${high}), closing the window.`,
      why: `No candidates remain; ans = ${ans} is the earliest valid index.`,
      next: `Return ans = ${ans}.`
    },
    transition: { type: 'focus', durationMs: 360 }
  });

  const hasMatch = ans < n;
  trace.step({
    phase: 'complete',
    operation: hasMatch ? 'FOUND' : 'BOUND_END',
    title: hasMatch ? `Index ${ans}` : `End (${ans})`,
    codeLine: 12,
    codeAnnotations: { 12: `return ${ans}` },
    variables: { low, high, ans, result: ans, target },
    highlights: buildHighlights(n, low, high, hasMatch ? { [ans]: 'done' } : {}),
    pointers: exitPointers,
    metrics: { comparisons, remaining: 0 },
    state: {
      items,
      target,
      low,
      high,
      ans,
      mid: null,
      variant,
      callout: hasMatch
        ? `Earliest index where ${goalDesc} is ${ans} (value ${values[ans]}) in ${comparisons} comparison${comparisons === 1 ? '' : 's'}.`
        : `All ${n} element${n === 1 ? '' : 's'} fail ${goalDesc} — returning end index ${ans}.`,
      calloutTone: hasMatch ? 'done' : 'info'
    },
    explanation: {
      what: hasMatch
        ? `Earliest ${goalDesc} sits at index ${ans} (value ${values[ans]}).`
        : `Every element is ${isLower ? 'below' : 'at or below'} ${target}, so return ${ans}.`,
      why: `Settled in ${comparisons} comparison${comparisons === 1 ? '' : 's'} out of at most ⌈log₂(${n + 1})⌉.`
    },
    transition: { type: 'focus', durationMs: 320 }
  });

  return trace.build({
    result: {
      found: hasMatch,
      index: ans,
      comparisons
    }
  });
}
