import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAnimation } from './build.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(__dirname, '..');

export const ALLOWED_CATEGORIES = [
  'arrays',
  'linked-lists',
  'stacks',
  'queues',
  'trees',
  'heaps',
  'hash-tables',
  'graphs',
  'sorting',
  'searching',
  'recursion',
  'dynamic-programming',
  'backtracking',
  'coding-problems'
];

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function createTemplateHtml(title) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — DSA Animation</title>
  <!-- {{BUILD_BANNER}} -->
  <style>
/* {{STYLES}} */
  </style>
</head>
<body>
  <div id="app"></div>
  <script>
/* {{APP_SCRIPT}} */
  </script>
</body>
</html>
`;
}

function createStylesCss() {
  return `@import "../../../../shared/styles/base.css";

/* Scoped styles for this animation only. Prefer shared design tokens in tokens.css. */
`;
}

function createAlgorithmJs(title) {
  return `import { createTraceBuilder } from '../../../../shared/educational/trace-builder.js';
import { ok, parseNumberArray } from '../../../../shared/input/validators.js';

export const CODE_LINES = [
  '// Replace with exact algorithm steps for ${title}',
  'function solve(items) {',
  '  return items;',
  '}'
];

export const CODE_LANGUAGES = {
  javascript: { label: 'JS', lines: CODE_LINES },
  python: {
    label: 'Python',
    lines: ['# Replace with exact steps for ${title}', 'def solve(items):', '  return items'],
    lineMap: { 2: 2, 3: 3 }
  },
  cpp: {
    label: 'C++',
    lines: ['// Replace with exact steps for ${title}', 'auto solve(const vector<int>& items) {', '  return items;', '}']
  },
  java: {
    label: 'Java',
    lines: ['// Replace with exact steps for ${title}', 'public static int[] solve(int[] items) {', '  return items;', '}']
  }
};

export function validateInput(raw) {
  const arrRes = parseNumberArray(raw?.array ?? '', {
    minLength: 1,
    maxLength: 20,
    minValue: -999,
    maxValue: 999
  });
  if (!arrRes.ok) return arrRes;
  return ok({ items: arrRes.value });
}

export function generateTrace(validated) {
  const trace = createTraceBuilder({ maxSteps: 2000 });
  const items = validated.items.map((value, idx) => ({ id: \`item-\${idx}\`, value }));

  trace.step({
    phase: 'init',
    operation: 'INIT',
    title: 'Initial State',
    codeLine: 2,
    variables: { n: items.length },
    highlights: {},
    pointers: [],
    state: { items },
    explanation: {
      what: \`Initialized \${items.length} elements.\`,
      why: 'Ready to begin execution.',
      next: 'Step forward to trace execution.'
    },
    transition: { type: 'none', durationMs: 0 }
  });

  trace.step({
    phase: 'complete',
    operation: 'COMPLETE',
    title: 'Done',
    codeLine: 3,
    variables: { n: items.length },
    highlights: Object.fromEntries(items.map((item) => [item.id, 'done'])),
    pointers: [],
    state: { items },
    summary: \`Completed \${items.length} items.\`,
    explanation: {
      what: 'Finished algorithm execution.',
      why: 'All post-conditions satisfied.'
    },
    transition: { type: 'focus', durationMs: 280 }
  });

  return trace.build();
}
`;
}

function createRendererJs() {
  return `import { createArrayView } from '../../../../shared/components/array-view.js';

export function createRenderer(stageContainer) {
  const arrayView = createArrayView(stageContainer, {
    mode: 'cells',
    showIndices: true
  });

  return {
    render(step, context) {
      if (!step) return;
      arrayView.render({
        items: step.state?.items || [],
        highlights: step.highlights,
        pointers: step.pointers,
        transition: step.transition
      }, context);
    }
  };
}
`;
}

function createMainJs(title, category) {
  return `import { createAnimationShell } from '../../../../shared/components/shell.js';
import { createInputBar } from '../../../../shared/input/input-bar.js';
import { generatePresetArray } from '../../../../shared/input/presets.js';
import { randomSeed } from '../../../../shared/utilities/prng.js';
import { CODE_LANGUAGES, generateTrace, validateInput } from './algorithm.js';
import { createRenderer } from './renderer.js';

const root = document.getElementById('app');
const shell = createAnimationShell(root, {
  title: ${JSON.stringify(title)},
  category: ${JSON.stringify(category)},
  legend: [
    { state: 'idle', label: 'Unvisited' },
    { state: 'active', label: 'Active' },
    { state: 'compare', label: 'Comparing' },
    { state: 'mutate', label: 'Updating' },
    { state: 'done', label: 'Complete' }
  ],
  code: {
    title: ${JSON.stringify(title)},
    defaultLanguage: 'javascript',
    languages: CODE_LANGUAGES
  }
});

const renderer = createRenderer(shell.stageCanvas);

shell.player.on('step', ({ step, durationMs, reducedMotion, direction }) => {
  renderer.render(step, { durationMs, reducedMotion, direction });
});

function loadRawInput(raw, seed = null) {
  const checked = validateInput(raw);
  if (!checked.ok) {
    return checked;
  }
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const trace = generateTrace(checked.value);
  const traceMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 100) / 100;
  shell.player.setSteps(trace.steps, { meta: { ...trace.meta, seed, traceMs } });
  return { ok: true };
}

createInputBar(shell.inputMount, {
  fields: [
    { id: 'array', label: 'Array', value: '10, 4, 7, 2, 9', placeholder: 'e.g. 10, 4, 7, 2, 9' }
  ],
  presets: [
    { id: 'standard', label: 'Standard', values: { array: '10, 4, 7, 2, 9' } },
    { id: 'sorted', label: 'Already sorted', values: { array: '2, 4, 7, 9, 10' } },
    { id: 'reverse', label: 'Reverse sorted', values: { array: '10, 9, 7, 4, 2' } },
    { id: 'single', label: 'Single element', values: { array: '42' } }
  ],
  onApply: (values) => loadRawInput(values),
  onRandomize: () => {
    const seed = randomSeed();
    const { values } = generatePresetArray('random', 7, { min: 1, max: 60, seed });
    loadRawInput({ array: values.join(', ') }, seed);
    return { array: values.join(', ') };
  }
});

loadRawInput({ array: '10, 4, 7, 2, 9' });
`;
}

function createAlgorithmTestJs(title) {
  return `import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateTrace, validateInput } from '../src/algorithm.js';

describe(${JSON.stringify(title)}, () => {
  it('validates nominal input and generates deterministic trace', () => {
    const valid = validateInput({ array: '10, 4, 7, 2, 9' });
    assert.equal(valid.ok, true);

    const a = generateTrace(valid.value);
    const b = generateTrace(valid.value);
    assert.equal(a.ok, true);
    assert.ok(a.steps.length >= 2);
    assert.deepEqual(a.steps, b.steps);
  });

  it('rejects invalid input cleanly', () => {
    const bad = validateInput({ array: '10, foo, 7' });
    assert.equal(bad.ok, false);
    assert.ok(bad.error);
  });
});
`;
}

/**
 * Scaffold a new isolated animation directory (invoked only on explicit animation creation).
 */
export function scaffoldAnimation(category, slug, title, options = {}) {
  const repoRoot = options.repoRoot || DEFAULT_ROOT;
  if (!ALLOWED_CATEGORIES.includes(category)) {
    throw new Error(`Invalid category "${category}". Allowed: ${ALLOWED_CATEGORIES.join(', ')}`);
  }
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error(`Invalid slug "${slug}". Use lowercase kebab-case (e.g. "binary-search").`);
  }
  if (!title || !title.trim()) {
    throw new Error('Title must be non-empty.');
  }

  const animDir = path.join(repoRoot, 'animations', category, slug);
  if (fs.existsSync(animDir)) {
    throw new Error(`Animation directory already exists: ${animDir}`);
  }

  const srcDir = path.join(animDir, 'src');
  const testsDir = path.join(animDir, 'tests');
  fs.mkdirSync(srcDir, { recursive: true });
  fs.mkdirSync(testsDir, { recursive: true });

  fs.writeFileSync(path.join(srcDir, 'template.html'), createTemplateHtml(title.trim()), 'utf8');
  fs.writeFileSync(path.join(srcDir, 'styles.css'), createStylesCss(), 'utf8');
  fs.writeFileSync(path.join(srcDir, 'algorithm.js'), createAlgorithmJs(title.trim()), 'utf8');
  fs.writeFileSync(path.join(srcDir, 'renderer.js'), createRendererJs(), 'utf8');
  fs.writeFileSync(path.join(srcDir, 'main.js'), createMainJs(title.trim(), category), 'utf8');
  fs.writeFileSync(path.join(testsDir, 'algorithm.test.js'), createAlgorithmTestJs(title.trim()), 'utf8');

  if (options.build !== false) {
    buildAnimation(animDir, { repoRoot });
  }

  return animDir;
}

function main() {
  const [category, slug, ...titleParts] = process.argv.slice(2);
  const title = titleParts.join(' ');
  if (!category || !slug || !title) {
    console.error('Usage: node tools/scaffold.mjs <category> <slug> "<Title>"');
    process.exit(1);
  }
  const animDir = scaffoldAnimation(category, slug, title);
  console.log(`Scaffolded ${path.relative(DEFAULT_ROOT, animDir).replace(/\\/g, '/')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
