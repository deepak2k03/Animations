# Animation Authoring Guide

Follow this guide whenever creating a new requested animation.

---

## Step 1: Scaffold the Isolated Folder

```bash
npm run scaffold -- <category> <slug> "<Animation Title>"
```

Example categories: `arrays`, `linked-lists`, `stacks`, `queues`, `trees`, `heaps`, `hash-tables`, `graphs`, `sorting`, `searching`, `recursion`, `dynamic-programming`, `backtracking`, `coding-problems`.

This creates:
```text
animations/<category>/<slug>/
├── index.html           # Built standalone deliverable
├── src/
│   ├── template.html    # HTML skeleton
│   ├── styles.css       # Imports shared/styles/* + optional scoped styles
│   ├── algorithm.js     # Pure validation + model + TraceBuilder generator
│   ├── renderer.js      # Stage renderer (SVG / Canvas / ArrayView / FLIP)
│   └── main.js          # Connects shell, timeline, input, panels & renderer
└── tests/
    └── algorithm.test.js
```

---

## Step 2: Design the Pure Algorithm & Trace (`src/algorithm.js`)

Keep `src/algorithm.js` **100% pure** (no `document`, `window`, or DOM/SVG imports):

1. Export `CODE_LINES`: an array of crisp, faithful code/pseudocode lines matching the exact operations animated.
2. Export `validateInput(rawInput)`: use `shared/input/validators.js` and return `{ ok: true, value }` or `{ ok: false, error, field }`.
3. Export `generateTrace(validatedInput, options)`:
   - Instantiate `createTraceBuilder({ maxSteps: 2000 })`.
   - Record an explicit `'init'` step before mutations begin.
   - Record one meaningful atomic step per comparison, pointer advance, branch decision, structural mutation, or return.
   - Populate `codeLine` (1-based), `variables`, `highlights`, `pointers`, `state` (cloned snapshot), `explanation: { what, why, next }`, and `transition` hint.
   - Record a clear `'complete'` final step summarizing the final invariant/output.

---

## Step 3: Build the Stage Renderer (`src/renderer.js`)

1. Prefer `shared/components/array-view.js` for 1D arrays/stacks/queues or `shared/components/graph-primitives.js` for SVG nodes/edges/pointers.
2. Make `render(step, context)` **idempotent**: given any `step` (whether reached via Play, Step Back, or Seek), the stage must accurately reflect `step.state`, `step.highlights`, and `step.pointers`.
3. Apply smooth transitions only when `!context.reducedMotion && context.direction === 'forward'` (or gently during scrubbing), using `playFlip` or `TweenRunner` so rapid user scrubbing cancels smoothly.

---

## Step 4: Wire Everything in `src/main.js`

Use `createAnimationShell(root, config)` from `shared/components/shell.js`, wire `createInputBar`, `createTimelinePlayer`, `createCodePanel`, `createExplanationPanel`, `createVariablesPanel`, and connect `player.on('step', ...)` to your renderer and educational panels.

---

## Step 5: Write Edge-Case Tests (`tests/algorithm.test.js`)

Test at minimum:
- Canonical standard input (verify final output + exact operation trace invariants)
- Empty / minimum valid input
- Single element
- Duplicate values
- Already sorted and reverse sorted inputs (where relevant)
- Invalid inputs (ensure `validateInput` returns `{ ok: false, error }` cleanly)
- Step-count and determinism checks (two calls with identical input produce deep-equal traces)

---

## Step 6: Build & Validate

```bash
npm run build -- animations/<category>/<slug>
node --test animations/<category>/<slug>/tests/*.test.js
npm run check
```

Then open `animations/<category>/<slug>/index.html` directly in a browser (`file://`) and verify visually across desktop/mobile widths, keyboard navigation, and reduced motion.
