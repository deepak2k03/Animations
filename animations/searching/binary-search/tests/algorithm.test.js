import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateTrace, validateInput } from '../src/algorithm.js';

function runBinarySearch(rawArray, rawTarget) {
  const checked = validateInput({ array: rawArray, target: rawTarget });
  assert.equal(checked.ok, true, checked.error);
  return generateTrace(checked.value);
}

describe('Binary Search algorithm & trace invariants', () => {
  it('locates a target accurately and maintains narrowing [low..high] bounds', () => {
    const trace = runBinarySearch('2, 5, 8, 12, 16, 23, 38, 56, 72, 91', '23');
    assert.deepEqual(trace.result, { found: true, index: 5, comparisons: 3 });

    const last = trace.steps[trace.steps.length - 1];
    assert.equal(last.operation, 'FOUND');
    assert.equal(last.phase, 'complete');
    assert.equal(last.highlights['item-5'], 'done');

    // Verify invariants across all steps: low <= high until exhausted, mid within [low..high], deterministic replay
    let prevRemaining = Infinity;
    for (const step of trace.steps) {
      const { low, high, mid } = step.state;
      if (mid !== null) {
        assert.ok(mid >= low && mid <= high, `mid (${mid}) out of [${low}..${high}]`);
      }
      if (step.operation === 'DISCARD_LEFT' || step.operation === 'DISCARD_RIGHT') {
        const rem = Math.max(0, high - low + 1);
        assert.ok(rem < prevRemaining, 'search window must strictly shrink after discard');
        prevRemaining = rem;
      }
    }

    const replay = runBinarySearch('2, 5, 8, 12, 16, 23, 38, 56, 72, 91', '23');
    assert.deepEqual(trace.steps, replay.steps);
  });

  it('handles missing targets cleanly and preserves crossed low > high bounds pointers', () => {
    const midMiss = runBinarySearch('2, 5, 8, 12, 16, 23, 38, 56', '20');
    const midExit = midMiss.steps[midMiss.steps.length - 2];
    const midFinal = midMiss.steps[midMiss.steps.length - 1];
    assert.equal(midExit.operation, 'LOOP_EXIT');
    assert.equal(midFinal.operation, 'NOT_FOUND');
    assert.equal(midFinal.state.low, 5);
    assert.equal(midFinal.state.high, 4);
    assert.deepEqual(
      midFinal.pointers.map((p) => `${p.name}:${p.target}:${p.tone}`),
      ['low:5:mutate', 'high:4:mutate']
    );

    const belowMin = runBinarySearch('2, 5, 8, 12', '-5');
    const belowFinal = belowMin.steps[belowMin.steps.length - 1];
    assert.equal(belowFinal.state.high, -1);
    assert.ok(belowFinal.pointers.some((p) => p.name === 'high' && p.target === -1));

    const aboveMax = runBinarySearch('2, 5, 8, 12', '200');
    const aboveFinal = aboveMax.steps[aboveMax.steps.length - 1];
    assert.equal(aboveFinal.state.low, 4);
    assert.ok(aboveFinal.pointers.some((p) => p.name === 'low' && p.target === 4));
  });

  it('supports lower_bound and upper_bound variants accurately across duplicates and boundaries', () => {
    const dupInput = validateInput({ array: '-12, -4, 0, 5, 5, 5, 19, 42', target: '5' }).value;
    const lb = generateTrace(dupInput, { variant: 'lower_bound' });
    assert.equal(lb.result.found, true);
    assert.equal(lb.result.index, 3);
    assert.equal(lb.steps[lb.steps.length - 1].operation, 'FOUND');

    const ub = generateTrace(dupInput, { variant: 'upper_bound' });
    assert.equal(ub.result.found, true);
    assert.equal(ub.result.index, 6);

    const aboveInput = validateInput({ array: '2, 5, 8, 12', target: '99' }).value;
    const lbPastEnd = generateTrace(aboveInput, { variant: 'lower_bound' });
    assert.equal(lbPastEnd.result.found, false);
    assert.equal(lbPastEnd.result.index, 4);
    assert.equal(lbPastEnd.steps[lbPastEnd.steps.length - 1].operation, 'BOUND_END');

    const emptyInput = validateInput({ array: '[]', target: '7' }).value;
    const ubEmpty = generateTrace(emptyInput, { variant: 'upper_bound' });
    assert.equal(ubEmpty.result.found, false);
    assert.equal(ubEmpty.result.index, 0);
  });

  it('finds boundary elements (index 0 and index n - 1)', () => {
    const first = runBinarySearch('4, 9, 15, 22, 31, 48', '4');
    assert.equal(first.result.found, true);
    assert.equal(first.result.index, 0);

    const last = runBinarySearch('4, 9, 15, 22, 31, 48', '48');
    assert.equal(last.result.found, true);
    assert.equal(last.result.index, 5);
  });

  it('handles edge cases: empty array, single element, duplicates, negatives, and max length', () => {
    const empty = runBinarySearch('[]', '7');
    assert.deepEqual(empty.result, { found: false, index: -1, comparisons: 0 });
    assert.equal(empty.steps[empty.steps.length - 1].operation, 'NOT_FOUND');

    const singleHit = runBinarySearch('42', '42');
    assert.deepEqual(singleHit.result, { found: true, index: 0, comparisons: 1 });

    const singleMiss = runBinarySearch('42', '10');
    assert.deepEqual(singleMiss.result, { found: false, index: -1, comparisons: 1 });

    const dupsNeg = runBinarySearch('-12, -4, 0, 5, 5, 5, 19, 42', '5');
    assert.equal(dupsNeg.result.found, true);
    assert.equal([-12, -4, 0, 5, 5, 5, 19, 42][dupsNeg.result.index], 5);

    const maxArr = Array.from({ length: 20 }, (_, i) => i * 5);
    const maxRun = runBinarySearch(maxArr.join(', '), '95');
    assert.equal(maxRun.result.found, true);
    assert.equal(maxRun.result.index, 19);
    assert.ok(maxRun.result.comparisons <= 5);
  });

  it('rejects unsorted, non-numeric, blank, and oversized inputs cleanly', () => {
    assert.equal(validateInput({ array: '', target: '5' }).ok, false);
    assert.equal(validateInput({ array: '10, 4, 8', target: '4' }).ok, false);
    assert.equal(validateInput({ array: '1, abc, 5', target: '5' }).ok, false);
    assert.equal(validateInput({ array: '1, 2, 3', target: 'xyz' }).ok, false);
    assert.equal(validateInput({ array: Array.from({ length: 21 }, (_, i) => i).join(','), target: '1' }).ok, false);
  });
});
