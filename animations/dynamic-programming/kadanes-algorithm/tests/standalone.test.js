import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createDomStub } from '../../../../tests/helpers/dom-stub.mjs';

describe("Kadane's Algorithm standalone index.html bundle", () => {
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

    // Initial render: 9 default elements, 4 language tabs, gliding code rail active, no debug drawer
    const cellsBefore = appMount.querySelectorAll('.dsa-cell');
    assert.equal(cellsBefore.length, 9);
    const langTabs = appMount.querySelectorAll('.dsa-lang-tab');
    assert.equal(langTabs.length, 4);
    const codeGlider = appMount.querySelectorAll('.dsa-code-glider')[0];
    assert.equal(codeGlider.style.opacity, '1');
    assert.equal(appMount.querySelectorAll('.dsa-debug-drawer').length, 0);

    // Step forward -> persistent DOM cell reuse + gliding code rail updates
    const stepForwardBtn = appMount.querySelectorAll('.dsa-transport-buttons')[0].querySelectorAll('button')[3];
    stepForwardBtn.dispatchEvent({ type: 'click' });
    assert.equal(appMount.querySelectorAll('.dsa-cell')[0], cellsBefore[0]);
    assert.match(codeGlider.style.transform, /translate3d\(0,\s*\d+(?:\.\d+)?px,\s*0\)/);

    // Switch to Python tab -> 13 lines
    langTabs[1].dispatchEvent({ type: 'click' });
    assert.equal(langTabs[1].getAttribute('aria-selected'), 'true');
    assert.equal(appMount.querySelectorAll('.dsa-code-line').length, 13);

    // Custom preset dropdown exists and loads All negative preset cleanly
    const presetTrigger = appMount.querySelectorAll('.dsa-dropdown-trigger')[1];
    assert.ok(presetTrigger, 'Expected custom preset dropdown trigger');
    const presetMenu = appMount.querySelectorAll('.dsa-dropdown-menu')[1];
    const allNegOption = presetMenu.querySelectorAll('.dsa-dropdown-option')[1];
    allNegOption.dispatchEvent({ type: 'click' });
    assert.equal(appMount.querySelectorAll('.dsa-cell').length, 6);
  });
});
