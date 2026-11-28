import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CODE_LANGUAGES, CODE_LINES, generateTrace, validateInput } from '../src/algorithm.js';

function bruteForceMaxSubarray(arr) {
  let best = -Infinity;
  for (let i = 0; i < arr.length; i += 1) {
    let sum = 0;
    for (let j = i; j < arr.length; j += 1) {
      sum += arr[j];
      if (sum > best) best = sum;
    }
  }
  return best;
}

describe("Kadane's Algorithm pure trace & validation", () => {
  it('validates custom inputs and rejects empty or malformed arrays cleanly', () => {
    assert.equal(validateInput({ array: '[-2, 1, -3, 4]' }).ok, true);
    assert.deepEqual(validateInput({ array: '3 5 -2 8' }).value.array, [3, 5, -2, 8]);
    assert.equal(validateInput({ array: '[]' }).ok, false);
    assert.equal(validateInput({ array: '' }).ok, false);
    assert.equal(validateInput({ array: '1, abc, 3' }).ok, false);
    assert.equal(validateInput({ array: new Array(17).fill(1).join(',') }).ok, false);
    assert.equal(validateInput({ array: '1000' }).ok, false);
  });

  it('finds maximum subarray on classic mixed input with exact range and steps', () => {
    const trace = generateTrace({ array: [-2, 1, -3, 4, -1, 2, 1, -5, 4] });
    assert.equal(trace.ok, true);
    assert.equal(trace.result.bestSum, 6);
    assert.equal(trace.result.bestStart, 3);
    assert.equal(trace.result.bestEnd, 6);
    assert.deepEqual(trace.result.subarray, [4, -1, 2, 1]);

    const last = trace.steps[trace.steps.length - 1];
    assert.equal(last.phase, 'complete');
    assert.equal(last.operation, 'DONE');
    assert.equal(last.pointers.length, 2);
    assert.equal(last.pointers[0].target, 3);
    assert.equal(last.pointers[1].target, 6);
  });

  it('handles all-negative, all-positive, single-element, and zero/duplicate edge cases', () => {
    const allNeg = generateTrace({ array: [-8, -3, -6, -2, -5, -4] });
    assert.equal(allNeg.result.bestSum, -2);
    assert.equal(allNeg.result.bestStart, 3);
    assert.equal(allNeg.result.bestEnd, 3);

    const allPos = generateTrace({ array: [3, 5, 2, 8, 1] });
    assert.equal(allPos.result.bestSum, 19);
    assert.equal(allPos.result.bestStart, 0);
    assert.equal(allPos.result.bestEnd, 4);
    assert.equal(allPos.meta.restarts, 0);

    const singlePos = generateTrace({ array: [42] });
    assert.equal(singlePos.result.bestSum, 42);
    assert.equal(singlePos.steps.length, 2);

    const singleNeg = generateTrace({ array: [-7] });
    assert.equal(singleNeg.result.bestSum, -7);
    assert.equal(singleNeg.result.bestStart, 0);
    assert.equal(singleNeg.result.bestEnd, 0);

    const zeros = generateTrace({ array: [0, -2, 0, 3, 0, -1, 2] });
    assert.equal(zeros.result.bestSum, 4);
  });

  it('maintains step invariants, valid codeLines, determinism, and matches brute-force oracle', () => {
    const cases = [
      [1, 2],
      [2, -5],
      [-1, -2, -3],
      [5, -2, 3, -1, 2, -6, 4, 3, -2, 5, -1, 2, -8, 6, 1, -2]
    ];

    for (const arr of cases) {
      const a = generateTrace({ array: arr });
      const b = generateTrace({ array: arr });
      assert.deepEqual(a, b, 'Trace must be deterministic');
      assert.equal(a.result.bestSum, bruteForceMaxSubarray(arr));

      for (const step of a.steps) {
        if (step.operation === 'INIT' || step.operation === 'UPDATE_BEST' || step.operation === 'KEEP_BEST' || step.operation === 'DONE') {
          assert.ok(step.state.bestSum >= step.state.currSum, 'bestSum invariant violated');
        }
        assert.ok(step.state.bestStart <= step.state.bestEnd, 'bestStart <= bestEnd violated');
        const lines = Array.isArray(step.codeLine) ? step.codeLine : [step.codeLine];
        for (const ln of lines) {
          assert.ok(ln >= 1 && ln <= CODE_LINES.length, `Invalid codeLine ${ln}`);
          assert.ok(CODE_LANGUAGES.python.lineMap[ln] >= 1, `Missing Python lineMap for ${ln}`);
        }
      }
    }
  });
});
