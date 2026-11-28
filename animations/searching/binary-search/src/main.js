import { createAnimationShell } from '../../../../shared/components/shell.js';
import { createInputBar } from '../../../../shared/input/input-bar.js';
import { generatePresetArray } from '../../../../shared/input/presets.js';
import { el } from '../../../../shared/utilities/dom.js';
import { createSeededRng, randomInt, randomSeed } from '../../../../shared/utilities/prng.js';
import { CODE_LANGUAGES, VARIANTS, generateTrace, validateInput } from './algorithm.js';
import { createRenderer } from './renderer.js';

const DEFAULT_ARRAY = '2, 5, 8, 12, 16, 23, 38, 56, 72, 91';
const DEFAULT_TARGET = '23';

let currentVariant = 'classic';
let lastRawInput = { array: DEFAULT_ARRAY, target: DEFAULT_TARGET };
let lastSeed = null;

const root = document.getElementById('app');
const shell = createAnimationShell(root, {
  title: 'Binary Search',
  category: 'Searching',
  subtitle: 'Halve a sorted interval in O(log n) time',
  legend: [
    { state: 'idle', label: 'Active' },
    { state: 'active', label: 'Bounds' },
    { state: 'target', label: 'Midpoint' },
    { state: 'compare', label: 'Compare' },
    { state: 'done', label: 'Found' },
    { state: 'muted', label: 'Discarded' }
  ],
  code: {
    title: VARIANTS.classic.title,
    defaultLanguage: 'javascript',
    languages: CODE_LANGUAGES
  }
});

const variantTabs = new Map();
const variantGroup = el('div', {
  className: 'bs-variant-tabs',
  role: 'tablist',
  'aria-label': 'Binary search variant'
}, Object.values(VARIANTS).map((variantSpec) => {
  const tab = el('button', {
    type: 'button',
    role: 'tab',
    className: 'bs-variant-tab',
    'aria-selected': String(variantSpec.id === currentVariant),
    dataset: { variant: variantSpec.id },
    onClick: () => setVariant(variantSpec.id)
  }, variantSpec.label);
  variantTabs.set(variantSpec.id, tab);
  return tab;
}));
shell.stageToolbarRight.appendChild(variantGroup);

const renderer = createRenderer(shell.stageCanvas);

shell.player.on('step', ({ step, durationMs, reducedMotion, direction }) => {
  renderer.render(step, { durationMs, reducedMotion, direction });
});

function setVariant(nextId) {
  if (!VARIANTS[nextId] || nextId === currentVariant) return;
  currentVariant = nextId;
  for (const [id, tab] of variantTabs.entries()) {
    tab.setAttribute('aria-selected', String(id === currentVariant));
  }
  shell.codePanel.setProgram({
    title: VARIANTS[currentVariant].title,
    languages: VARIANTS[currentVariant].languages
  });
  loadRawInput(lastRawInput, lastSeed);
}

function loadRawInput(raw, seed = null) {
  const checked = validateInput(raw);
  if (!checked.ok) {
    return checked;
  }
  lastRawInput = { array: String(raw?.array ?? ''), target: String(raw?.target ?? '') };
  lastSeed = seed;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const trace = generateTrace(checked.value, { variant: currentVariant });
  const traceMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 100) / 100;
  shell.player.setSteps(trace.steps, { meta: { ...trace.meta, seed, traceMs } });
  return { ok: true };
}

createInputBar(shell.inputMount, {
  fields: [
    {
      id: 'array',
      label: 'Sorted Array (ascending)',
      value: DEFAULT_ARRAY,
      placeholder: 'e.g. 2, 5, 8, 12, 16, 23 or []'
    },
    {
      id: 'target',
      label: 'Target',
      value: DEFAULT_TARGET,
      placeholder: 'e.g. 23',
      compact: true
    }
  ],
  presets: [
    { id: 'standard', label: 'Standard hit (23)', values: { array: DEFAULT_ARRAY, target: '23' } },
    { id: 'missing', label: 'Target absent (20)', values: { array: '2, 5, 8, 12, 16, 23, 38, 56', target: '20' } },
    { id: 'first', label: 'First element', values: { array: '4, 9, 15, 22, 31, 48', target: '4' } },
    { id: 'last', label: 'Last element', values: { array: '4, 9, 15, 22, 31, 48', target: '48' } },
    { id: 'dups-neg', label: 'Duplicates & negatives', values: { array: '-12, -4, 0, 5, 5, 5, 19, 42', target: '5' } },
    { id: 'single-hit', label: 'Single element (hit)', values: { array: '42', target: '42' } },
    { id: 'single-miss', label: 'Single element (miss)', values: { array: '42', target: '10' } },
    { id: 'empty', label: 'Empty array []', values: { array: '[]', target: '7' } }
  ],
  onApply: (values) => loadRawInput(values),
  onRandomize: () => {
    const seed = randomSeed();
    const rng = createSeededRng(seed);
    const length = randomInt(rng, 7, 12);
    const { values } = generatePresetArray('sorted', length, { min: -15, max: 95, unique: true, seed });
    const pickPresent = rng() < 0.7;
    const target = pickPresent
      ? values[randomInt(rng, 0, values.length - 1)]
      : values[randomInt(rng, 0, values.length - 1)] + 1;
    const next = { array: values.join(', '), target: String(target) };
    loadRawInput(next, seed);
    return next;
  }
});

loadRawInput({ array: DEFAULT_ARRAY, target: DEFAULT_TARGET });
