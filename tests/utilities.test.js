import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clamp, deepClone, el, svgEl, clearElement } from '../shared/utilities/dom.js';
import { formatValue, formatCellValue, truncateText, deepEqual } from '../shared/utilities/format.js';
import { createSeededRng, randomInt, randomIntArray, shuffleWithRng } from '../shared/utilities/prng.js';
import { createEmitter } from '../shared/utilities/events.js';
import { createSpringEasing, easings, lerp, lerpPoint, quadBezierPoint, springs } from '../shared/animation/easing.js';
import { createDomStub } from './helpers/dom-stub.mjs';

describe('shared/utilities & easing', () => {
  it('clamp and deepClone behave deterministically', () => {
    assert.equal(clamp(15, 0, 10), 10);
    assert.equal(clamp(-3, 0, 10), 0);
    assert.equal(clamp(5, 0, 10), 5);
    assert.throws(() => clamp(1, 5, 2), RangeError);

    const original = { arr: [1, { b: 2 }], flag: true };
    const copy = deepClone(original);
    copy.arr[1].b = 99;
    assert.equal(original.arr[1].b, 2);
  });

  it('format helpers render special numbers, strings, and deepEqual accurately', () => {
    assert.equal(formatValue(Infinity), '∞');
    assert.equal(formatValue(-Infinity), '-∞');
    assert.equal(formatValue(NaN), 'NaN');
    assert.equal(formatValue(-0), '0');
    assert.equal(formatValue(null), 'null');
    assert.equal(formatCellValue(null), '∅');
    assert.equal(formatCellValue('nodeA'), 'nodeA');
    assert.equal(truncateText('abcdef', 4), 'abc…');
    assert.equal(deepEqual({ a: [1, 2] }, { a: [1, 2] }), true);
    assert.equal(deepEqual({ a: [1, 2] }, { a: [1, 3] }), false);
  });

  it('seeded PRNG reproduces identical sequences and shuffles', () => {
    const r1 = createSeededRng(12345);
    const r2 = createSeededRng(12345);
    const seq1 = randomIntArray(r1, 8, 1, 50, { unique: true, sorted: false });
    const seq2 = randomIntArray(r2, 8, 1, 50, { unique: true, sorted: false });
    assert.deepEqual(seq1, seq2);
    assert.equal(new Set(seq1).size, 8);

    const shuffled = shuffleWithRng(createSeededRng(42), [1, 2, 3, 4, 5]);
    assert.deepEqual([...shuffled].sort((a, b) => a - b), [1, 2, 3, 4, 5]);
    assert.equal(randomInt(createSeededRng(7), 3, 3), 3);
  });

  it('event emitter handles on, once, off, and clear cleanly', () => {
    const emitter = createEmitter();
    const seen = [];
    const unsub = emitter.on('ping', (v) => seen.push(`on:${v}`));
    emitter.once('ping', (v) => seen.push(`once:${v}`));
    emitter.emit('ping', 1);
    emitter.emit('ping', 2);
    unsub();
    emitter.emit('ping', 3);
    assert.deepEqual(seen, ['on:1', 'once:1', 'on:2']);
  });

  it('dom helpers build escaped text and SVG elements safely', () => {
    const doc = createDomStub();
    const node = el('div', { className: 'box', dataset: { state: 'active' } }, [
      el('span', null, '<script>alert(1)</script>', doc)
    ], doc);
    assert.equal(node.className, 'box');
    assert.equal(node.getAttribute('data-state'), 'active');
    assert.equal(node.children[0].children[0].textContent, '<script>alert(1)</script>');

    const circle = svgEl('circle', { cx: '10', cy: '20', r: '5' }, null, doc);
    assert.equal(circle.namespaceURI, 'http://www.w3.org/2000/svg');
    assert.equal(circle.getAttribute('r'), '5');

    clearElement(node);
    assert.equal(node.children.length, 0);
  });

  it('easing and interpolation boundary values hold', () => {
    for (const fn of [...Object.values(easings), ...Object.values(springs)]) {
      assert.equal(fn(0), 0);
      assert.equal(Math.round(fn(1) * 1e9) / 1e9, 1);
      assert.ok(Number.isFinite(fn(0.5)) && fn(0.5) > 0);
    }
    const customOverdamped = createSpringEasing({ stiffness: 120, damping: 32 });
    assert.equal(customOverdamped(0), 0);
    assert.equal(customOverdamped(1), 1);
    assert.ok(customOverdamped(0.4) > 0 && customOverdamped(0.4) < 1);
    assert.equal(lerp(10, 20, 0.25), 12.5);
    assert.deepEqual(lerpPoint({ x: 0, y: 10 }, { x: 10, y: 30 }, 0.5), { x: 5, y: 20 });
    assert.deepEqual(quadBezierPoint({ x: 0, y: 0 }, { x: 5, y: 10 }, { x: 10, y: 0 }, 0.5), { x: 5, y: 5 });
  });
});
