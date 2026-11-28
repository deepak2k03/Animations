import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseGraphInput,
  parseNumberArray,
  parseSingleNumber,
  parseStringTokens
} from '../shared/input/validators.js';
import { generatePresetArray } from '../shared/input/presets.js';

describe('shared/input validators & presets', () => {
  it('parseNumberArray accepts bracketed, comma, and space formats', () => {
    assert.deepEqual(parseNumberArray('[10, 4, 7, 2, 9]').value, [10, 4, 7, 2, 9]);
    assert.deepEqual(parseNumberArray('10 4 7 2 9').value, [10, 4, 7, 2, 9]);
    assert.deepEqual(parseNumberArray(' -5, 0, 12.5 ').value, [-5, 0, 12.5]);
  });

  it('parseNumberArray enforces constraints cleanly', () => {
    assert.equal(parseNumberArray('').ok, false);
    assert.equal(parseNumberArray('', { allowEmpty: true }).ok, true);
    assert.equal(parseNumberArray('[10, 4').ok, false);
    assert.equal(parseNumberArray('1, abc, 3').ok, false);
    assert.equal(parseNumberArray('1, 2.5', { integerOnly: true }).ok, false);
    assert.equal(parseNumberArray('1, 2, 2', { allowDuplicates: false }).ok, false);
    assert.equal(parseNumberArray('1, 5, 3', { requireSorted: 'asc' }).ok, false);
    assert.equal(parseNumberArray('1, 3, 5', { requireSorted: 'asc' }).ok, true);
    assert.equal(parseNumberArray('1, 2, 3, 4', { maxLength: 3 }).ok, false);
  });

  it('parseSingleNumber & parseStringTokens validate edge cases', () => {
    assert.equal(parseSingleNumber('42').value, 42);
    assert.equal(parseSingleNumber('').ok, false);
    assert.equal(parseSingleNumber('Infinity').ok, false);
    assert.equal(parseSingleNumber('4.2', { integerOnly: true }).ok, false);

    assert.deepEqual(parseStringTokens('A, B, C').value, ['A', 'B', 'C']);
    assert.equal(parseStringTokens('bad$token').ok, false);
  });

  it('parseGraphInput supports undirected, directed, weighted, and isolated nodes', () => {
    const undir = parseGraphInput('A-B, B-C, D');
    assert.equal(undir.ok, true);
    assert.deepEqual(undir.value.nodes, ['A', 'B', 'C', 'D']);
    assert.equal(undir.value.edges.length, 2);

    const dir = parseGraphInput('0->1:4, 1->2:7', { directed: true, weighted: true });
    assert.equal(dir.ok, true);
    assert.deepEqual(dir.value.edges, [
      { from: '0', to: '1', weight: 4 },
      { from: '1', to: '2', weight: 7 }
    ]);

    assert.equal(parseGraphInput('A->B', { directed: false }).ok, false);
    assert.equal(parseGraphInput('A-A', { allowSelfLoops: false }).ok, false);
    assert.equal(parseGraphInput('A->B:-3', { directed: true, weighted: true, allowNegativeWeights: false }).ok, false);
  });

  it('generatePresetArray produces valid edge-case patterns reproducibly', () => {
    assert.deepEqual(generatePresetArray('empty', 5).values, []);
    assert.equal(generatePresetArray('single', 5, { seed: 9 }).values.length, 1);

    const sorted = generatePresetArray('sorted', 6, { seed: 11, unique: true }).values;
    for (let i = 1; i < sorted.length; i += 1) {
      assert.ok(sorted[i] > sorted[i - 1]);
    }

    const eq = generatePresetArray('all-equal', 5, { seed: 22 }).values;
    assert.equal(new Set(eq).size, 1);
  });
});
