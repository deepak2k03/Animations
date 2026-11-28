import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileAnimationHtml } from './lib/bundle-esm.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(__dirname, '..');

/**
 * Discover all animation folders containing src/main.js under animations/<category>/<slug>.
 * @param {string} repoRoot
 * @returns {string[]}
 */
export function discoverAnimations(repoRoot = DEFAULT_ROOT) {
  const animationsRoot = path.join(repoRoot, 'animations');
  if (!fs.existsSync(animationsRoot)) return [];

  const results = [];
  for (const catEntry of fs.readdirSync(animationsRoot, { withFileTypes: true })) {
    if (!catEntry.isDirectory()) continue;
    const catDir = path.join(animationsRoot, catEntry.name);
    for (const animEntry of fs.readdirSync(catDir, { withFileTypes: true })) {
      if (!animEntry.isDirectory()) continue;
      const animDir = path.join(catDir, animEntry.name);
      if (fs.existsSync(path.join(animDir, 'src', 'main.js'))) {
        results.push(animDir);
      }
    }
  }
  return results.sort();
}

/**
 * Build or verify a single animation directory.
 * @param {string} animDir
 * @param {{ repoRoot?: string, check?: boolean }} [options]
 */
export function buildAnimation(animDir, options = {}) {
  const repoRoot = options.repoRoot || DEFAULT_ROOT;
  const checkOnly = Boolean(options.check);
  const absAnimDir = path.resolve(repoRoot, animDir);
  const outPath = path.join(absAnimDir, 'index.html');

  const { html } = compileAnimationHtml(absAnimDir, repoRoot);

  if (checkOnly) {
    if (!fs.existsSync(outPath)) {
      return { ok: false, path: outPath, reason: 'missing index.html' };
    }
    const existing = fs.readFileSync(outPath, 'utf8');
    if (existing !== html) {
      return { ok: false, path: outPath, reason: 'stale index.html (run npm run build:all)' };
    }
    return { ok: true, path: outPath, unchanged: true };
  }

  fs.writeFileSync(outPath, html, 'utf8');
  return { ok: true, path: outPath, bytes: Buffer.byteLength(html, 'utf8') };
}

function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const all = args.includes('--all');
  const targets = args.filter((a) => !a.startsWith('--'));

  const dirs = all ? discoverAnimations(DEFAULT_ROOT) : targets;
  if (dirs.length === 0) {
    if (all) {
      console.log('No animations found under animations/ — nothing to build.');
      process.exit(0);
    }
    console.error('Usage: node tools/build.mjs <animation-dir> | --all [--check]');
    process.exit(1);
  }

  let hasError = false;
  for (const dir of dirs) {
    const res = buildAnimation(dir, { repoRoot: DEFAULT_ROOT, check });
    const rel = path.relative(DEFAULT_ROOT, res.path).replace(/\\/g, '/');
    if (!res.ok) {
      console.error(`FAIL ${rel}: ${res.reason}`);
      hasError = true;
    } else if (check) {
      console.log(`OK   ${rel} (up to date)`);
    } else {
      console.log(`BUILT ${rel} (${res.bytes} bytes)`);
    }
  }

  if (hasError) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
