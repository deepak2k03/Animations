import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDomStub } from './helpers/dom-stub.mjs';
import { createAnimationShell } from '../shared/components/shell.js';
import { createArrayView } from '../shared/components/array-view.js';
import {
  computeClippedLine,
  createEdgeGroup,
  createMemoryCell,
  createNodeGroup,
  createPointerTag,
  createSvgCanvas,
  ensureArrowMarkers
} from '../shared/components/graph-primitives.js';
import { createInputBar } from '../shared/input/input-bar.js';
import { createCodePanel, tokenizeCodeLine } from '../shared/educational/code-panel.js';
import { createTraceBuilder } from '../shared/educational/trace-builder.js';

describe('shared/components & shell integration', () => {
  let prevDocument;

  beforeEach(() => {
    prevDocument = globalThis.document;
    globalThis.document = createDomStub();
  });

  afterEach(() => {
    globalThis.document = prevDocument;
  });

  it('createAnimationShell synchronizes educational panels, controls, and keyboard without debug drawer', () => {
    const root = globalThis.document.createElement('div');
    const shell = createAnimationShell(root, {
      title: 'Foundation Harness',
      category: 'testing',
      subtitle: 'Verification harness',
      legend: [
        { state: 'idle', label: 'Idle' },
        { state: 'compare', label: 'Compare' }
      ],
      code: {
        title: 'Kernel',
        language: 'JS',
        lines: ['let i = 0;', 'compare(a[i], target);']
      }
    });

    const tb = createTraceBuilder();
    tb.step({
      phase: 'init',
      operation: 'INIT',
      codeLine: 1,
      variables: { i: 0 },
      state: { values: [4, 8] },
      explanation: { what: 'Init i = 0', why: 'Begin at index 0' }
    });
    tb.step({
      phase: 'complete',
      operation: 'DONE',
      codeLine: 2,
      variables: { i: 1 },
      state: { values: [4, 8] },
      summary: 'Finished cleanly',
      explanation: { what: 'Compare complete', why: 'Post-condition met' }
    });

    shell.player.setSteps(tb.build().steps, { meta: { seed: 42, traceMs: 0.25 } });

    // Code line 1 highlighted + code glider positioned cleanly
    const activeLines = root.querySelectorAll('.dsa-code-line--active');
    assert.equal(activeLines.length, 1);
    assert.equal(activeLines[0].getAttribute('data-line'), '1');
    const glider = root.querySelectorAll('.dsa-code-glider')[0];
    assert.equal(glider.style.opacity, '1');
    assert.match(glider.style.transform, /translate3d\(0,\s*0(?:\.0+)?px,\s*0\)/);

    // Keyboard ArrowRight steps forward -> code glider moves smoothly to line 2
    globalThis.document.dispatchEvent({
      type: 'keydown',
      key: 'ArrowRight',
      target: root,
      preventDefault() { this.defaultPrevented = true; }
    });
    assert.equal(shell.player.getState().currentIndex, 1);
    assert.match(glider.style.transform, /translate3d\(0,\s*24(?:\.0+)?px,\s*0\)/);
    assert.equal(shell.statusBanner.root.hidden, false);
    assert.equal(shell.statusBanner.root.textContent, 'Finished cleanly');

    // Keyboard ignored when target is an INPUT element
    const fakeInput = globalThis.document.createElement('input');
    globalThis.document.dispatchEvent({
      type: 'keydown',
      key: 'Home',
      target: fakeInput,
      preventDefault() { this.defaultPrevented = true; }
    });
    assert.equal(shell.player.getState().currentIndex, 1);

    // Confirm clean header (only Theme toggle button) and no developer debug inspector
    assert.equal(root.querySelectorAll('.dsa-header-actions')[0].querySelectorAll('button').length, 1);
    assert.equal(root.querySelectorAll('.dsa-debug-drawer').length, 0);

    // '?' key still opens keyboard shortcuts modal without a header button
    const modal = root.querySelectorAll('.dsa-modal-backdrop')[0];
    assert.equal(modal.hidden, true);
    globalThis.document.dispatchEvent({
      type: 'keydown',
      key: '?',
      target: root,
      preventDefault() { this.defaultPrevented = true; }
    });
    assert.equal(modal.hidden, false);

    shell.destroy();
  });

  it('createArrayView renders cells, bars, pointers, and empty arrays cleanly', () => {
    const container = globalThis.document.createElement('div');
    const view = createArrayView(container, { mode: 'cells', showAddresses: true });

    view.render({
      items: [{ id: 'a', value: 10 }, { id: 'b', value: 25 }],
      highlights: { a: 'compare', b: 'done' },
      pointers: [{ name: 'i', target: 0, label: 'i=0', tone: 'compare' }],
      range: { start: 0, end: 1 }
    });

    const firstCell = container.querySelectorAll('.dsa-cell')[0];
    const ptrEl = container.querySelectorAll('.dsa-gliding-pointer')[0];
    const bracketEl = container.querySelectorAll('.dsa-range-bracket')[0];
    assert.equal(container.querySelectorAll('.dsa-cell').length, 2);
    assert.equal(container.querySelectorAll('.dsa-pointer-badge').length, 1);
    assert.equal(container.querySelectorAll('.dsa-cell-addr').length, 2);
    assert.equal(bracketEl.style.opacity, '1');

    // Subsequent step with same keys preserves DOM nodes in place for smooth CSS transitions
    view.render({
      items: [{ id: 'a', value: 10 }, { id: 'b', value: 25 }],
      highlights: { a: 'muted', b: 'active' },
      pointers: [{ name: 'i', target: 1, label: 'i=1', tone: 'active' }],
      range: { start: 1, end: 1 }
    });
    assert.equal(container.querySelectorAll('.dsa-cell')[0], firstCell);
    assert.equal(container.querySelectorAll('.dsa-gliding-pointer')[0], ptrEl);
    assert.equal(firstCell.getAttribute('data-state'), 'muted');

    // Out-of-bounds crossed pointer targets (-1 and n) stay rendered cleanly
    view.render({
      items: [{ id: 'a', value: 10 }, { id: 'b', value: 25 }],
      highlights: { a: 'muted', b: 'muted' },
      pointers: [
        { name: 'low', target: 2, label: 'low', tone: 'mutate', position: 'above' },
        { name: 'high', target: -1, label: 'high', tone: 'mutate', position: 'above' }
      ],
      range: null
    });
    const visiblePtrs = container.querySelectorAll('.dsa-gliding-pointer').filter((p) => p.style.opacity === '1');
    assert.equal(visiblePtrs.length, 2);
    assert.equal(visiblePtrs[0].getAttribute('data-pointer'), 'low');
    assert.equal(visiblePtrs[1].getAttribute('data-pointer'), 'high');

    view.setMode('bars');
    view.render({ items: [5, 15, 30] });
    assert.equal(container.querySelectorAll('.dsa-bar').length, 3);

    view.render({ items: [] });
    assert.equal(container.querySelectorAll('.dsa-status-banner')[0].hidden, false);
  });

  it('graph-primitives compute clipped geometry and build valid SVG groups', () => {
    const clipped = computeClippedLine(0, 0, 100, 0, 20, 25);
    assert.equal(clipped.x1, 20);
    assert.equal(clipped.x2, 75);
    assert.equal(clipped.length, 55);

    const svg = createSvgCanvas({ width: 400, height: 200 });
    ensureArrowMarkers(svg);
    assert.equal(svg.querySelectorAll('marker').length, 6);

    svg.appendChild(createEdgeGroup({ id: 'e1', x1: 40, y1: 100, x2: 200, y2: 100, directed: true, label: '7' }));
    svg.appendChild(createNodeGroup({ id: 'n1', x: 40, y: 100, label: 'A', state: 'active' }));
    svg.appendChild(createMemoryCell({ id: 'm1', x: 220, y: 80, value: 42, nextLabel: 'null', address: '0x104' }));
    svg.appendChild(createPointerTag({ x: 40, y: 76, label: 'head' }));

    assert.equal(svg.children.length, 5); // defs + 4 groups
  });

  it('createInputBar reports validation errors without clearing prior state', () => {
    const host = globalThis.document.createElement('div');
    let appliedCount = 0;
    const bar = createInputBar(host, {
      fields: [{ id: 'arr', label: 'Array', value: '1, 2' }],
      presets: [{ id: 'p1', label: 'Preset 1', values: { arr: '5, 6, 7' } }],
      onApply: ({ arr }) => {
        if (arr.includes('bad')) return { ok: false, error: 'Invalid token' };
        appliedCount += 1;
        return { ok: true };
      }
    });

    bar.setValues({ arr: 'bad' });
    const form = host.querySelector('form');
    form.dispatchEvent({ type: 'submit', preventDefault() {} });
    assert.equal(appliedCount, 0);
    assert.equal(host.querySelectorAll('.dsa-error-banner')[0].hidden, false);

    bar.setValues({ arr: '9, 10' });
    form.dispatchEvent({ type: 'submit', preventDefault() {} });
    assert.equal(appliedCount, 1);
    assert.equal(host.querySelectorAll('.dsa-error-banner')[0].hidden, true);
  });

  it('createCodePanel supports syntax highlighting and JS/Python/C++/Java switching with lineMap', () => {
    const host = globalThis.document.createElement('div');
    const tokens = tokenizeCodeLine('  return mid # done', 'python');
    assert.ok(tokens.some((t) => t.type === 'kw' && t.text === 'return'));
    assert.ok(tokens.some((t) => t.type === 'cm' && t.text === '# done'));

    const panel = createCodePanel(host, {
      title: 'Search',
      defaultLanguage: 'javascript',
      languages: {
        javascript: { label: 'JS', lines: ['function f() {', '  return -1;', '}'] },
        python: { label: 'Python', lines: ['def f():', '  return -1'], lineMap: { 2: 2, 3: 2 } },
        cpp: { label: 'C++', lines: ['int f() {', '  return -1;', '}'] },
        java: { label: 'Java', lines: ['int f() {', '  return -1;', '}'] }
      }
    });

    const tabs = host.querySelectorAll('.dsa-lang-tab');
    assert.equal(tabs.length, 4);
    assert.equal(host.querySelectorAll('.dsa-tok--kw').length > 0, true);

    panel.highlight(3, { 3: 'end' });
    assert.equal(host.querySelectorAll('.dsa-code-line--active')[0].getAttribute('data-line'), '3');

    // Switch to Python tab -> canonical line 3 remaps via lineMap to Python line 2
    tabs[1].dispatchEvent({ type: 'click' });
    assert.equal(panel.getLanguage(), 'python');
    assert.equal(host.querySelectorAll('.dsa-code-line--active')[0].getAttribute('data-line'), '2');
    assert.equal(host.querySelectorAll('.dsa-code-note')[1].textContent, 'end');

    // setProgram updates algorithm title & code while keeping current language tab
    panel.setProgram({
      title: 'Lower Bound',
      languages: {
        javascript: { label: 'JS', lines: ['function lb() {', '  return 0;', '}'] },
        python: { label: 'Python', lines: ['def lb():', '  return 0'] }
      }
    });
    assert.equal(panel.getLanguage(), 'python');
    assert.match(host.querySelectorAll('.dsa-panel-header')[0].textContent, /Lower Bound/);
    assert.equal(host.querySelectorAll('.dsa-code-line').length, 2);
    panel.destroy();
  });

  it('animates range shrinking, gliding pointers, and code glider smoothly across RAF frames', () => {
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCancelRaf = globalThis.cancelAnimationFrame;
    const queue = new Map();
    let seq = 1;
    globalThis.requestAnimationFrame = (cb) => {
      const id = seq++;
      queue.set(id, cb);
      return id;
    };
    globalThis.cancelAnimationFrame = (id) => queue.delete(id);

    const flushRaf = (ts) => {
      const batch = [...queue.entries()];
      queue.clear();
      for (const [, cb] of batch) cb(ts);
    };

    try {
      const container = globalThis.document.createElement('div');
      const view = createArrayView(container, { mode: 'cells' });
      const items = [10, 20, 30, 40].map((v, idx) => ({ id: `k-${idx}`, value: v }));

      // Give stub slots distinct horizontal offsets (64px apart, 56px wide)
      view.render({
        items,
        pointers: [{ name: 'low', target: 0, label: 'low', tone: 'active' }],
        range: { start: 0, end: 3 }
      }, { durationMs: 0, direction: 'reset' });

      const slots = container.querySelectorAll('.dsa-array-slot');
      slots.forEach((s, i) => {
        s.offsetLeft = i * 64;
        s.offsetWidth = 56;
        s.offsetTop = 86;
        s.offsetHeight = 74;
      });
      // Re-anchor initial geometry cleanly with real slot coordinates
      view.render({
        items,
        pointers: [{ name: 'low', target: 0, label: 'low', tone: 'active' }],
        range: { start: 0, end: 3 }
      }, { durationMs: 0, direction: 'reset' });

      const bracketEl = container.querySelectorAll('.dsa-range-bracket')[0];
      const ptrEl = container.querySelectorAll('.dsa-gliding-pointer')[0];
      const initWidth = parseFloat(bracketEl.style.width);
      const initRight = -8 + initWidth;

      // Shrink window from [0..3] to [2..3] over 500ms
      view.render({
        items,
        pointers: [{ name: 'low', target: 2, label: 'low', tone: 'active' }],
        range: { start: 2, end: 3 }
      }, { durationMs: 500, direction: 'forward', reducedMotion: false });

      // Frame 1 at t = 0ms -> sets startTime = 0
      flushRaf(0);
      // Frame 2 at t = 200ms -> intermediate interpolated state!
      flushRaf(200);

      const midX = parseFloat(bracketEl.style.transform.match(/translate3d\(([-\d.]+)px/)?.[1]);
      const midW = parseFloat(bracketEl.style.width);
      assert.ok(midX > -8 && midX < 2 * 64 - 8, `Expected midX (${midX}) strictly between -8 and 120`);
      assert.ok(Math.abs((midX + midW) - initRight) < 0.5, 'Stationary right edge must stay locked while shrinking left');

      const ptrMidX = parseFloat(ptrEl.style.transform.match(/translate3d\(([-\d.]+)px/)?.[1]);
      assert.ok(ptrMidX > 28 && ptrMidX < 2 * 64 + 28, `Expected pointer midX (${ptrMidX}) strictly between 28 and 156`);

      // Frame 3 at t = 550ms -> finishes cleanly at exact target
      flushRaf(550);
      const endX = parseFloat(bracketEl.style.transform.match(/translate3d\(([-\d.]+)px/)?.[1]);
      assert.ok(Math.abs(endX - (2 * 64 - 8)) < 0.2);

      // Verify CodePanel glider also emits smooth intermediate Y positions
      const codeHost = globalThis.document.createElement('div');
      const codePanel = createCodePanel(codeHost, {
        title: 'Test',
        language: 'JS',
        lines: ['line 1', 'line 2', 'line 3']
      });
      codeHost.querySelectorAll('.dsa-code-line').forEach((r, idx) => {
        r.offsetTop = idx * 24;
        r.offsetHeight = 24;
      });
      codePanel.highlight(1, null, { durationMs: 0, direction: 'reset' });
      codePanel.highlight(3, null, { durationMs: 400, direction: 'forward' });
      flushRaf(1000);
      flushRaf(1150);
      const glider = codeHost.querySelectorAll('.dsa-code-glider')[0];
      const gliderMidY = parseFloat(glider.style.transform.match(/translate3d\(0,\s*([-\d.]+)px/)?.[1]);
      assert.ok(gliderMidY > 0 && gliderMidY < 48, `Expected code glider midY (${gliderMidY}) strictly between 0 and 48`);
      flushRaf(1500);
      const gliderEndY = parseFloat(glider.style.transform.match(/translate3d\(0,\s*([-\d.]+)px/)?.[1]);
      assert.ok(Math.abs(gliderEndY - 48) < 0.2);

      view.destroy();
      codePanel.destroy();
    } finally {
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.cancelAnimationFrame = prevCancelRaf;
    }
  });
});
