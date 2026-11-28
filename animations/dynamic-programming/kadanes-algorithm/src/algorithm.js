import { createTraceBuilder } from '../../../../shared/educational/trace-builder.js';
import { parseNumberArray } from '../../../../shared/input/validators.js';
import { formatValue } from '../../../../shared/utilities/format.js';

export const CODE_LINES = [
  'function maxSubarray(arr) {',
  '  let currSum = arr[0], bestSum = arr[0];',
  '  let currStart = 0, bestStart = 0, bestEnd = 0;',
  '  for (let i = 1; i < arr.length; i++) {',
  '    if (arr[i] > currSum + arr[i]) {',
  '      currSum = arr[i];',
  '      currStart = i;',
  '    } else {',
  '      currSum = currSum + arr[i];',
  '    }',
  '    if (currSum > bestSum) {',
  '      bestSum = currSum;',
  '      bestStart = currStart; bestEnd = i;',
  '    }',
  '  }',
  '  return bestSum;',
  '}'
];

export const CODE_LANGUAGES = {
  javascript: {
    label: 'JS',
    syntax: 'javascript',
    lines: CODE_LINES
  },
  python: {
    label: 'Python',
    syntax: 'python',
    lines: [
      'def max_subarray(arr):',
      '    curr_sum = best_sum = arr[0]',
      '    curr_start = best_start = best_end = 0',
      '    for i in range(1, len(arr)):',
      '        if arr[i] > curr_sum + arr[i]:',
      '            curr_sum = arr[i]',
      '            curr_start = i',
      '        else:',
      '            curr_sum = curr_sum + arr[i]',
      '        if curr_sum > best_sum:',
      '            best_sum = curr_sum',
      '            best_start, best_end = curr_start, i',
      '    return best_sum'
    ],
    lineMap: {
      1: 1,
      2: 2,
      3: 3,
      4: 4,
      5: 5,
      6: 6,
      7: 7,
      8: 8,
      9: 9,
      10: 9,
      11: 10,
      12: 11,
      13: 12,
      14: 12,
      15: 13,
      16: 13,
      17: 13
    }
  },
  cpp: {
    label: 'C++',
    syntax: 'cpp',
    lines: [
      'int maxSubarray(const vector<int>& arr) {',
      '  int currSum = arr[0], bestSum = arr[0];',
      '  int currStart = 0, bestStart = 0, bestEnd = 0;',
      '  for (int i = 1; i < (int)arr.size(); i++) {',
      '    if (arr[i] > currSum + arr[i]) {',
      '      currSum = arr[i];',
      '      currStart = i;',
      '    } else {',
      '      currSum = currSum + arr[i];',
      '    }',
      '    if (currSum > bestSum) {',
      '      bestSum = currSum;',
      '      bestStart = currStart; bestEnd = i;',
      '    }',
      '  }',
      '  return bestSum;',
      '}'
    ]
  },
  java: {
    label: 'Java',
    syntax: 'java',
    lines: [
      'int maxSubarray(int[] arr) {',
      '  int currSum = arr[0], bestSum = arr[0];',
      '  int currStart = 0, bestStart = 0, bestEnd = 0;',
      '  for (int i = 1; i < arr.length; i++) {',
      '    if (arr[i] > currSum + arr[i]) {',
      '      currSum = arr[i];',
      '      currStart = i;',
      '    } else {',
      '      currSum = currSum + arr[i];',
      '    }',
      '    if (currSum > bestSum) {',
      '      bestSum = currSum;',
      '      bestStart = currStart; bestEnd = i;',
      '    }',
      '  }',
      '  return bestSum;',
      '}'
    ]
  }
};

/**
 * Validate raw custom input for Kadane's Algorithm.
 * Requires at least 1 integer and caps length at 16 for clear stage legibility.
 *
 * @param {{ array?: unknown }} raw
 * @returns {{ ok: boolean, value?: { array: number[] }, error?: string }}
 */
export function validateInput(raw) {
  const parsed = parseNumberArray(raw?.array, {
    minLength: 1,
    maxLength: 16,
    minValue: -999,
    maxValue: 999
  });
  if (!parsed.ok) {
    const trimmed = String(raw?.array ?? '').trim();
    if (trimmed === '' || trimmed === '[]') {
      return {
        ok: false,
        error: 'Enter at least 1 integer (e.g. -2, 1, -3, 4) so a non-empty subarray exists.'
      };
    }
    return { ok: false, error: parsed.error };
  }
  return { ok: true, value: { array: parsed.value } };
}

function buildHighlights(n, activeStart, activeEnd, { compareIdx = null, doneRange = null, mutateIdx = null } = {}) {
  const map = {};
  for (let idx = 0; idx < n; idx += 1) {
    if (doneRange && idx >= doneRange[0] && idx <= doneRange[1]) {
      map[idx] = 'done';
    } else if (mutateIdx === idx) {
      map[idx] = 'mutate';
    } else if (compareIdx === idx) {
      map[idx] = 'compare';
    } else if (idx >= activeStart && idx <= activeEnd) {
      map[idx] = 'active';
    } else {
      map[idx] = 'muted';
    }
  }
  return map;
}

function buildPointers({ startIdx = null, iIdx = null, bestStart = null, bestEnd = null, complete = false } = {}) {
  const ptrs = [];
  if (complete) {
    if (bestStart !== null) {
      ptrs.push({ name: 'bestStart', target: bestStart, label: 'start', side: 'above', tone: 'done' });
    }
    if (bestEnd !== null) {
      ptrs.push({ name: 'bestEnd', target: bestEnd, label: 'end', side: 'above', tone: 'done' });
    }
    return ptrs;
  }
  if (startIdx !== null) {
    ptrs.push({ name: 'currStart', target: startIdx, label: 'start', side: 'above', tone: 'active' });
  }
  if (iIdx !== null) {
    ptrs.push({ name: 'i', target: iIdx, label: 'i', side: 'below', tone: 'compare' });
  }
  return ptrs;
}

/**
 * Generate a pure, deterministic animation trace for Kadane's Maximum Subarray Algorithm.
 *
 * @param {{ array: number[] }} input
 */
export function generateTrace(input) {
  const arr = input.array.slice();
  const n = arr.length;
  const items = arr.map((value, idx) => ({ id: `item-${idx}`, value }));
  const tb = createTraceBuilder({ maxSteps: 200 });

  let currSum = arr[0];
  let bestSum = arr[0];
  let currStart = 0;
  let bestStart = 0;
  let bestEnd = 0;
  let comparisons = 0;
  let restarts = 0;

  tb.step({
    phase: 'init',
    operation: 'INIT',
    codeLine: [2, 3],
    codeAnnotations: {
      2: `currSum = ${currSum}, bestSum = ${bestSum}`,
      3: 'currStart = 0, best = [0..0]'
    },
    variables: {
      i: 0,
      currSum,
      bestSum,
      currStart
    },
    metrics: { comparisons, restarts },
    highlights: buildHighlights(n, 0, 0),
    pointers: buildPointers({ startIdx: 0, iIdx: 0 }),
    state: {
      items,
      currSum,
      bestSum,
      currStart,
      bestStart,
      bestEnd,
      activeEnd: 0,
      compareExpr: null,
      bestUpdated: false,
      callout: `Seed currSum and bestSum with arr[0] = ${formatValue(arr[0])}.`,
      calloutTone: 'info'
    },
    explanation: {
      contextLabel: 'Range [0 .. 0]',
      what: `Initialize currSum = ${arr[0]} and bestSum = ${arr[0]} at index 0.`,
      why: 'Starting from arr[0] handles all-negative arrays accurately without assuming 0.',
      next: n > 1 ? 'Scan index 1 to decide whether to extend or restart.' : 'Single element scanned; return bestSum.'
    }
  });

  for (let i = 1; i < n; i += 1) {
    const val = arr[i];
    const extendedSum = currSum + val;
    const shouldRestart = val > extendedSum;
    comparisons += 1;

    // 1. Compare extending vs restarting
    tb.step({
      phase: 'compare',
      operation: 'COMPARE',
      codeLine: 5,
      codeAnnotations: {
        5: `${val} ${shouldRestart ? '>' : '<='} ${extendedSum}`
      },
      variables: {
        i,
        currSum,
        bestSum,
        currStart
      },
      metrics: { comparisons, restarts },
      highlights: buildHighlights(n, currStart, i - 1, { compareIdx: i }),
      pointers: buildPointers({ startIdx: currStart, iIdx: i }),
      state: {
        items,
        currSum,
        bestSum,
        currStart,
        bestStart,
        bestEnd,
        activeEnd: i - 1,
        compareExpr: {
          leftLabel: `extend (${currSum} + ${val})`,
          leftVal: extendedSum,
          op: shouldRestart ? '<' : '>=',
          rightLabel: `restart (arr[${i}])`,
          rightVal: val
        },
        bestUpdated: false,
        callout: shouldRestart
          ? `Restarting at ${val} beats extending (${extendedSum}).`
          : `Extending (${extendedSum}) beats restarting at ${val}.`,
        calloutTone: 'compare'
      },
      explanation: {
        contextLabel: `i = ${i}, arr[${i}] = ${val}`,
        what: `Compare extending (${currSum} + ${val} = ${extendedSum}) vs starting fresh (${val}).`,
        why: shouldRestart
          ? `Previous prefix sum ${currSum} is negative, so carrying it reduces the total.`
          : `Previous prefix sum ${currSum} is non-negative, so keeping it helps or ties.`,
        next: shouldRestart
          ? `Discard [${currStart} .. ${i - 1}] and restart at index ${i}.`
          : `Extend active window to [${currStart} .. ${i}].`
      }
    });

    // 2. Extend or Restart currSum
    if (shouldRestart) {
      currSum = val;
      currStart = i;
      restarts += 1;
      tb.step({
        phase: 'mutate',
        operation: 'RESTART',
        codeLine: [6, 7],
        codeAnnotations: {
          6: `currSum = ${currSum}`,
          7: `currStart = ${currStart}`
        },
        variables: {
          i,
          currSum,
          bestSum,
          currStart,
          bestRange: `[${bestStart} .. ${bestEnd}]`
        },
        metrics: { comparisons, restarts },
        highlights: buildHighlights(n, currStart, i, { mutateIdx: i }),
        pointers: buildPointers({ startIdx: currStart, iIdx: i }),
        state: {
          items,
          currSum,
          bestSum,
          currStart,
          bestStart,
          bestEnd,
          activeEnd: i,
          compareExpr: {
            leftLabel: 'new currSum',
            leftVal: currSum,
            op: '→',
            rightLabel: 'window',
            rightVal: `[${currStart} .. ${i}]`
          },
          bestUpdated: false,
          callout: `Restarted fresh subarray at index ${i} with currSum = ${currSum}.`,
          calloutTone: 'warn'
        },
        explanation: {
          contextLabel: `Window [${currStart} .. ${i}]`,
          what: `Reset currSum = ${currSum} and move currStart = ${i}.`,
          why: 'Any subarray ending at i that includes earlier elements would have a smaller sum.',
          next: `Check whether currSum (${currSum}) beats bestSum (${bestSum}).`
        }
      });
    } else {
      currSum = extendedSum;
      tb.step({
        phase: 'inspect',
        operation: 'EXTEND',
        codeLine: 9,
        codeAnnotations: {
          9: `currSum = ${currSum}`
        },
        variables: {
          i,
          currSum,
          bestSum,
          currStart,
          bestRange: `[${bestStart} .. ${bestEnd}]`
        },
        metrics: { comparisons, restarts },
        highlights: buildHighlights(n, currStart, i),
        pointers: buildPointers({ startIdx: currStart, iIdx: i }),
        state: {
          items,
          currSum,
          bestSum,
          currStart,
          bestStart,
          bestEnd,
          activeEnd: i,
          compareExpr: {
            leftLabel: 'extended currSum',
            leftVal: currSum,
            op: '→',
            rightLabel: 'window',
            rightVal: `[${currStart} .. ${i}]`
          },
          bestUpdated: false,
          callout: `Extended window [${currStart} .. ${i}] to currSum = ${currSum}.`,
          calloutTone: 'info'
        },
        explanation: {
          contextLabel: `Window [${currStart} .. ${i}]`,
          what: `Extend subarray to [${currStart} .. ${i}] with currSum = ${currSum}.`,
          why: 'Adding arr[i] to the current prefix yields at least as much as starting over.',
          next: `Compare currSum (${currSum}) against bestSum (${bestSum}).`
        }
      });
    }

    // 3. Check & optionally update bestSum
    const isNewBest = currSum > bestSum;
    comparisons += 1;
    if (isNewBest) {
      bestSum = currSum;
      bestStart = currStart;
      bestEnd = i;
      tb.step({
        phase: 'mutate',
        operation: 'UPDATE_BEST',
        codeLine: [12, 13],
        codeAnnotations: {
          12: `bestSum = ${bestSum}`,
          13: `best = [${bestStart}..${bestEnd}]`
        },
        variables: {
          i,
          currSum,
          bestSum,
          currStart,
          bestRange: `[${bestStart} .. ${bestEnd}]`
        },
        metrics: { comparisons, restarts },
        highlights: buildHighlights(n, currStart, i, { doneRange: [bestStart, bestEnd] }),
        pointers: buildPointers({ startIdx: currStart, iIdx: i }),
        state: {
          items,
          currSum,
          bestSum,
          currStart,
          bestStart,
          bestEnd,
          activeEnd: i,
          compareExpr: {
            leftLabel: 'currSum',
            leftVal: currSum,
            op: '>',
            rightLabel: 'new bestSum',
            rightVal: bestSum
          },
          bestUpdated: true,
          callout: `New best sum ${bestSum} found on [${bestStart} .. ${bestEnd}].`,
          calloutTone: 'done'
        },
        explanation: {
          contextLabel: `Best [${bestStart} .. ${bestEnd}]`,
          what: `Update bestSum = ${bestSum} and record range [${bestStart} .. ${bestEnd}].`,
          why: `Current subarray sum ${currSum} exceeds the previous global maximum.`,
          next: i + 1 < n ? `Advance i to ${i + 1}.` : 'All elements processed; return bestSum.'
        }
      });
    } else {
      tb.step({
        phase: 'compare',
        operation: 'KEEP_BEST',
        codeLine: 11,
        codeAnnotations: {
          11: `${currSum} <= ${bestSum}`
        },
        variables: {
          i,
          currSum,
          bestSum,
          currStart,
          bestRange: `[${bestStart} .. ${bestEnd}]`
        },
        metrics: { comparisons, restarts },
        highlights: buildHighlights(n, currStart, i),
        pointers: buildPointers({ startIdx: currStart, iIdx: i }),
        state: {
          items,
          currSum,
          bestSum,
          currStart,
          bestStart,
          bestEnd,
          activeEnd: i,
          compareExpr: {
            leftLabel: 'currSum',
            leftVal: currSum,
            op: '≤',
            rightLabel: 'bestSum',
            rightVal: bestSum
          },
          bestUpdated: false,
          callout: `bestSum stays ${bestSum} at [${bestStart} .. ${bestEnd}].`,
          calloutTone: 'info'
        },
        explanation: {
          contextLabel: `Best [${bestStart} .. ${bestEnd}]`,
          what: `Keep bestSum = ${bestSum} since currSum (${currSum}) ≤ ${bestSum}.`,
          why: 'The previously recorded subarray remains the global maximum so far.',
          next: i + 1 < n ? `Advance i to ${i + 1}.` : 'All elements processed; return bestSum.'
        }
      });
    }
  }

  const bestLen = bestEnd - bestStart + 1;
  const summary = `Max subarray sum is ${bestSum} on [${bestStart} .. ${bestEnd}] (${bestLen} ${bestLen === 1 ? 'element' : 'elements'}).`;

  tb.step({
    phase: 'complete',
    operation: 'DONE',
    codeLine: 16,
    codeAnnotations: {
      16: `return ${bestSum}`
    },
    variables: {
      i: n,
      currSum,
      bestSum,
      currStart
    },
    metrics: { comparisons, restarts },
    highlights: buildHighlights(n, bestStart, bestEnd, { doneRange: [bestStart, bestEnd] }),
    pointers: buildPointers({ bestStart, bestEnd, complete: true }),
    summary,
    summaryTone: 'done',
    state: {
      items,
      currSum,
      bestSum,
      currStart: bestStart,
      bestStart,
      bestEnd,
      activeEnd: bestEnd,
      compareExpr: {
        leftLabel: `subarray [${bestStart} .. ${bestEnd}]`,
        leftVal: `[${arr.slice(bestStart, bestEnd + 1).join(', ')}]`,
        op: '=',
        rightLabel: 'bestSum',
        rightVal: bestSum
      },
      bestUpdated: true,
      callout: '',
      calloutTone: 'done'
    },
    explanation: {
      contextLabel: `Result ${bestSum}`,
      what: `Return bestSum = ${bestSum} from subarray [${bestStart} .. ${bestEnd}].`,
      why: `Scanned ${n} element${n === 1 ? '' : 's'} in O(n) time and O(1) extra space.`,
      next: null
    }
  });

  const built = tb.build();
  return {
    ok: true,
    steps: built.steps,
    result: {
      bestSum,
      bestStart,
      bestEnd,
      subarray: arr.slice(bestStart, bestEnd + 1)
    },
    summary,
    meta: {
      ...built.meta,
      n,
      comparisons,
      restarts
    }
  };
}
