import { createAnimationShell } from '../../../../shared/components/shell.js';
import { createInputBar } from '../../../../shared/input/input-bar.js';
import { createSeededRng, randomInt, randomSeed } from '../../../../shared/utilities/prng.js';
import { CODE_LANGUAGES, generateTrace, validateInput } from './algorithm.js';
import { createRenderer } from './renderer.js';

const DEFAULT_ARRAY = '-2, 1, -3, 4, -1, 2, 1, -5, 4';

const root = document.getElementById('app');
const shell = createAnimationShell(root, {
  title: "Kadane's Algorithm",
  category: 'Dynamic Programming',
  subtitle: 'Find the maximum-sum contiguous subarray in O(n) time',
  legend: [
    { state: 'active', label: 'Active' },
    { state: 'compare', label: 'Candidate' },
    { state: 'mutate', label: 'Restart' },
    { state: 'done', label: 'Best' },
    { state: 'muted', label: 'Discarded' }
  ],
  code: {
    title: "Kadane's Algorithm",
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
    {
      id: 'array',
      label: 'Integer Array',
      value: DEFAULT_ARRAY,
      placeholder: 'e.g. -2, 1, -3, 4, -1, 2, 1, -5, 4'
    }
  ],
  presets: [
    { id: 'classic', label: 'Classic mixed (sum 6)', values: { array: DEFAULT_ARRAY } },
    { id: 'all-neg', label: 'All negative (sum -2)', values: { array: '-8, -3, -6, -2, -5, -4' } },
    { id: 'all-pos', label: 'All positive (sum 19)', values: { array: '3, 5, 2, 8, 1' } },
    { id: 'restart', label: 'Late restart (sum 13)', values: { array: '4, -10, 2, 7, -1, 5' } },
    { id: 'zeros', label: 'Zeros & duplicates', values: { array: '0, -2, 0, 3, 0, -1, 2' } },
    { id: 'single', label: 'Single element (42)', values: { array: '42' } },
    { id: 'single-neg', label: 'Single negative (-7)', values: { array: '-7' } }
  ],
  onApply: (values) => loadRawInput(values),
  onRandomize: () => {
    const seed = randomSeed();
    const rng = createSeededRng(seed);
    const length = randomInt(rng, 6, 11);
    const values = [];
    for (let i = 0; i < length; i += 1) {
      values.push(randomInt(rng, -9, 9));
    }
    const next = { array: values.join(', ') };
    loadRawInput(next, seed);
    return next;
  }
});

loadRawInput({ array: DEFAULT_ARRAY });
