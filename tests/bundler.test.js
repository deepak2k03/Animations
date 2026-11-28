import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createDomStub } from './helpers/dom-stub.mjs';
import {
  bundleCssEntry,
  bundleJsEntry,
  scanTopLevelStatements,
  transformEsModule
} from '../tools/lib/bundle-esm.mjs';
import { buildAnimation } from '../tools/build.mjs';
import { scaffoldAnimation } from '../tools/scaffold.mjs';
import { validateRepo } from '../tools/validate.mjs';

describe('tools bundler, scaffolder, and validator', () => {
  it('scanTopLevelStatements ignores import/export inside comments, strings, templates, and regexes', () => {
    const code = `
      // import fake from './nope.js';
      /* export const nope = 1; */
      import { x } from './dep.js';
      const s = "import { a } from './b.js';";
      const t = \`hello \${(() => { const y = 'export default 1'; return y; })()} import x\`;
      const r = /import\\s+from/;
      export const out = x + s.length + t.length + Number(r.test('import from'));
    `;
    const stmts = scanTopLevelStatements(code);
    assert.ok(stmts.length >= 4);
    const transformed = transformEsModule(code, (spec) => `rel/${spec}`);
    assert.deepEqual(transformed.deps, ['rel/./dep.js']);
    assert.match(transformed.code, /__require\("rel\/\.\/dep\.js"\)/);
    assert.match(transformed.code, /exports\["out"\] = out;/);
  });

  it('bundleJsEntry bundles real ES modules including re-exports and executes cleanly in VM', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsa-bundle-'));
    try {
      fs.writeFileSync(path.join(tmp, 'math.js'), `
        export const PI = 3;
        export function double(n) { return n * 2; }
        export default function greet(name) { return \`hi \${name}\`; }
      `);
      fs.writeFileSync(path.join(tmp, 'barrel.js'), `
        export { default as greetAlias, double as timesTwo } from './math.js';
        export * from './math.js';
      `);
      fs.writeFileSync(path.join(tmp, 'main.js'), `
        import greet from './math.js';
        import * as barrelNs from './barrel.js';
        import { greetAlias, timesTwo, PI } from './barrel.js';
        globalThis.__bundleTestOut = \`\${greet('dev')}:\${greetAlias('es')}:\${timesTwo(PI)}:\${'default' in barrelNs}\`;
      `);

      const { script } = bundleJsEntry(path.join(tmp, 'main.js'), tmp);
      const sandbox = { globalThis: {} };
      sandbox.globalThis = sandbox;
      vm.runInNewContext(script, sandbox);
      assert.equal(sandbox.__bundleTestOut, 'hi dev:hi es:6:false');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('bundleJsEntry detects circular ES module dependencies', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsa-cycle-'));
    try {
      fs.writeFileSync(path.join(tmp, 'a.js'), `import { b } from './b.js'; export const a = b + 1;`);
      fs.writeFileSync(path.join(tmp, 'b.js'), `import { a } from './a.js'; export const b = a + 1;`);
      assert.throws(() => bundleJsEntry(path.join(tmp, 'a.js'), tmp), /Circular ES module dependency/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('bundleCssEntry deduplicates shared @imports', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsa-css-'));
    try {
      fs.writeFileSync(path.join(tmp, 'tokens.css'), `:root { --x: 1; }`);
      fs.writeFileSync(path.join(tmp, 'a.css'), `@import "./tokens.css"; .a { color: red; }`);
      fs.writeFileSync(path.join(tmp, 'b.css'), `@import "./tokens.css"; @import "./a.css"; .b { color: blue; }`);
      const { css } = bundleCssEntry(path.join(tmp, 'b.css'));
      assert.equal(css.match(/--x:\s*1/g)?.length, 1);
      assert.match(css, /\.a\b/);
      assert.match(css, /\.b\b/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('scaffoldAnimation + buildAnimation + validateRepo work end-to-end in an isolated temp workspace', () => {
    const repoRoot = path.resolve(import.meta.dirname, '..');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsa-e2e-'));
    try {
      // Symlink or copy shared/skills/docs/governance into tmp to test scaffold + validate cleanly
      fs.cpSync(path.join(repoRoot, 'shared'), path.join(tmp, 'shared'), { recursive: true });
      fs.cpSync(path.join(repoRoot, 'skills'), path.join(tmp, 'skills'), { recursive: true });
      fs.cpSync(path.join(repoRoot, '.agents'), path.join(tmp, '.agents'), { recursive: true });
      for (const f of ['AGENTS.md', 'RULES.md', 'README.md', 'package.json']) {
        fs.copyFileSync(path.join(repoRoot, f), path.join(tmp, f));
      }

      const animDir = scaffoldAnimation('searching', 'sample-fixture', 'Sample Fixture', { repoRoot: tmp });
      const htmlPath = path.join(animDir, 'index.html');
      assert.equal(fs.existsSync(htmlPath), true);

      const html = fs.readFileSync(htmlPath, 'utf8');
      assert.equal(html.includes('prefers-reduced-motion'), true);
      assert.equal(html.includes('__dsaDefine'), true);
      assert.equal(/<script[^>]+src=/i.test(html), false);

      // Extract the bundled standalone <script> and execute it against a fresh DOM stub
      const scriptMatch = html.match(/<script>\r?\n([\s\S]*?)\r?\n\s*<\/script>/);
      assert.ok(scriptMatch, 'Expected inline <script> block in compiled HTML');
      const stubDoc = createDomStub();
      const appMount = stubDoc.createElement('div');
      appMount.setAttribute('id', 'app');
      stubDoc.body.appendChild(appMount);
      stubDoc.getElementById = (id) => (id === 'app' ? appMount : null);
      const sandbox = {
        document: stubDoc,
        window: { location: { search: '' } },
        performance: { now: () => 0 },
        setTimeout,
        clearTimeout,
        console,
        Object, Array, Map, Set, Number, String, Boolean, Math, JSON, Error, TypeError, RangeError, RegExp, URLSearchParams
      };
      sandbox.globalThis = sandbox;
      vm.runInNewContext(scriptMatch[1], sandbox);
      assert.ok(appMount.querySelectorAll('.dsa-shell').length === 1);
      assert.ok(appMount.querySelectorAll('.dsa-cell').length === 5);

      assert.equal(buildAnimation(animDir, { repoRoot: tmp, check: true }).ok, true);
      const valRes = validateRepo(tmp);
      assert.equal(valRes.ok, true, valRes.errors.join('; '));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('validateRepo passes cleanly on the initialized foundation workspace', () => {
    const repoRoot = path.resolve(import.meta.dirname, '..');
    const res = validateRepo(repoRoot);
    assert.equal(res.ok, true, res.errors.join('; '));
  });
});
