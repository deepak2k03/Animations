import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createDomStub } from '../../../../tests/helpers/dom-stub.mjs';

describe('Binary Search standalone index.html bundle', () => {
  it('executes compiled index.html offline with zero external dependencies and full interaction', () => {
    const htmlPath = path.resolve(import.meta.dirname, '..', 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');

    assert.equal(/<script[^>]+src=/i.test(html), false);
    assert.equal(/<link[^>]+href\s*=\s*["']https?:/i.test(html), false);
    assert.equal(html.includes('prefers-reduced-motion'), true);

    const scriptMatch = html.match(/<script>\r?\n([\s\S]*?)\r?\n\s*<\/script>/);
    assert.ok(scriptMatch, 'Missing inline script in index.html');

    const doc = createDomStub();
    const appMount = doc.createElement('div');
    appMount.setAttribute('id', 'app');
    doc.body.appendChild(appMount);
    doc.getElementById = (id) => (id === 'app' ? appMount : null);

    const sandbox = {
      document: doc,
      window: { location: { search: '' } },
      performance: { now: () => 0 },
      setTimeout,
      clearTimeout,
      console,
      Object, Array, Map, Set, Number, String, Boolean, Math, JSON, Error, TypeError, RangeError, RegExp
    };
    sandbox.globalThis = sandbox;

    vm.runInNewContext(scriptMatch[1], sandbox);

    // Initial render: 10 default elements, 4 language tabs, gliding code rail active, halving meter at 100%
    const cellsBefore = appMount.querySelectorAll('.dsa-cell');
    assert.equal(cellsBefore.length, 10);
    const langTabs = appMount.querySelectorAll('.dsa-lang-tab');
    assert.equal(langTabs.length, 4);
    const codeGlider = appMount.querySelectorAll('.dsa-code-glider')[0];
    assert.equal(codeGlider.style.opacity, '1');
    const meterFill = appMount.querySelectorAll('.bs-meter-fill')[0];
    assert.equal(meterFill.style.width, '100.00%');
    assert.equal(appMount.querySelectorAll('.dsa-debug-drawer').length, 0);

    // Step forward -> persistent DOM cell reuse + gliding code rail updates without target connector wire
    const stepForwardBtn = appMount.querySelectorAll('.dsa-transport-buttons')[0].querySelectorAll('button')[3];
    stepForwardBtn.dispatchEvent({ type: 'click' });
    assert.equal(appMount.querySelectorAll('.dsa-cell')[0], cellsBefore[0]);
    assert.match(codeGlider.style.transform, /translate3d\(0,\s*72(?:\.0+)?px,\s*0\)/);
    assert.equal(appMount.querySelectorAll('.bs-connector-svg').length, 0);

    // Switch to Python tab & switch variant -> Python preserved across Lower Bound program swap
    langTabs[1].dispatchEvent({ type: 'click' });
    assert.equal(langTabs[1].getAttribute('aria-selected'), 'true');
    assert.equal(appMount.querySelectorAll('.dsa-code-line').length, 11);

    const variantTabs = appMount.querySelectorAll('.bs-variant-tab');
    assert.equal(variantTabs.length, 3);
    variantTabs[1].dispatchEvent({ type: 'click' });
    assert.equal(variantTabs[1].getAttribute('aria-selected'), 'true');
    assert.equal(appMount.querySelectorAll('.dsa-code-line').length, 10);
    assert.match(appMount.querySelectorAll('.bs-meter-budget')[0].textContent, /≤4/);
    variantTabs[0].dispatchEvent({ type: 'click' });

    // Jump to FOUND state -> comparison bridge updates cleanly without duplicate status banner
    const endBtn = appMount.querySelectorAll('.dsa-transport-buttons')[0].querySelectorAll('button')[4];
    endBtn.dispatchEvent({ type: 'click' });
    const bridge = appMount.querySelectorAll('.bs-bridge')[0];
    assert.equal(bridge.getAttribute('data-tone'), 'done');
    assert.match(bridge.textContent, /Found target 23 at index 5/);

    // Invalid unsorted input shows inline alert without breaking the 10-cell stage
    const arrayInput = appMount.querySelector('#dsa-field-array');
    arrayInput.value = '10, 4, 8';
    const form = appMount.querySelector('form');
    form.dispatchEvent({ type: 'submit', preventDefault() {} });
    const errBanner = appMount.querySelectorAll('.dsa-error-banner')[0];
    assert.equal(errBanner.hidden, false);
    assert.match(errBanner.textContent, /ascending/i);
    assert.equal(appMount.querySelectorAll('.dsa-cell').length, 10);

    // Apply empty array [] edge case
    arrayInput.value = '[]';
    form.dispatchEvent({ type: 'submit', preventDefault() {} });
    assert.equal(errBanner.hidden, true);
    endBtn.dispatchEvent({ type: 'click' });
    assert.match(bridge.textContent, /not found/i);
  });
});
