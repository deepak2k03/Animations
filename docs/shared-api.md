# Shared Foundation API Reference

All reusable modules live under `shared/` and use standard ES module exports.

---

## 1. Styles (`shared/styles/`)

- `tokens.css` — Light and dark theme CSS custom properties (`--bg-canvas`, `--bg-surface`, `--ink-primary`, `--state-idle`, `--state-active`, `--state-compare`, `--state-mutate`, `--state-target`, `--state-done`, `--state-muted`), typography scales, spacing, radii, and motion curves/durations.
- `layout.css` — Responsive `.dsa-shell` grid (`header`, primary `.dsa-stage`, synchronized `.dsa-inspector`, bottom transport & input dock), collapsed mobile/tablet breakpoints, and debug drawer layout.
- `components.css` — Styled buttons, inputs, error alerts, transport controls, code panel lines, variable watch chips, array cells/bars, pointer badges, SVG node/edge classes, tooltips, and reduced-motion/focus-visible styles.

---

## 2. Utilities (`shared/utilities/`)

- `dom.js`:
  - `el(tag, props, children)` — Create an HTML element safely (`className`, `dataset`, `style`, `on*` events, `attrs`; text nodes escaped automatically).
  - `svgEl(tag, attrs, children)` — Create an SVG namespace element safely.
  - `clearElement(node)` — Remove all child nodes efficiently.
  - `clamp(value, min, max)` — Numeric clamping.
- `format.js`:
  - `formatValue(value)` — Deterministic, compact human formatting for numbers (`∞`, `-∞`, `NaN`), `null`, `undefined`, strings, arrays, and objects.
  - `truncateText(text, maxLength)` — Safe ellipsis truncation.
- `prng.js`:
  - `createSeededRng(seed)` — Mulberry32 deterministic PRNG returning `() => number` in `[0, 1)`.
  - `randomSeed()` — Generates a crisp 32-bit integer seed.
  - `randomInt(rng, min, max)` — Inclusive integer sampling.
  - `randomIntArray(rng, length, min, max, options)` — Reproducible random arrays (optionally unique).
  - `shuffleWithRng(rng, array)` — Non-mutating Fisher-Yates shuffle.
- `events.js`:
  - `createEmitter()` — Minimal pub/sub emitter (`on`, `once`, `off`, `emit`, `clear`) returning clean unsubscribe callbacks.

---

## 3. Animation Engine (`shared/animation/`)

- `easing.js`:
  - `easings`: `linear`, `easeOutCubic`, `easeInOutCubic`, `easeOutExpo`, `easeOutQuint`, `easeOutBackSoft`.
  - `lerp(a, b, t)`, `lerpPoint(p1, p2, t)`.
- `timeline.js`:
  - `createTimelinePlayer(options)` → `{ setSteps, play, pause, togglePlay, restart, stepForward, stepBackward, seek, jumpToEnd, setSpeed, setReducedMotion, getState, getSteps, on, destroy }`.
  - Events: `'stepsLoaded'`, `'step'`, `'play'`, `'pause'`, `'complete'`, `'reset'`, `'speedChange'`, `'stateChange'`.
- `tween.js`:
  - `createTweenRunner(options)` → `{ animate({ duration, easing, onUpdate, onComplete }), cancelAll(), isActive() }`. Automatically resolves immediately when `isReducedMotion()` is true and pauses cleanly when cancelled.
  - `capturePositions(elements)` & `playFlip(elements, prevRects, options)` — Zero-dependency FLIP motion helper using GPU-composited `transform`.
- `queue.js`:
  - `createAnimationQueue()` → `{ enqueue(taskFn), run(), cancel(), isRunning() }` for cleanly cancelling multi-beat animations on rapid user scrubbing.

---

## 4. Input & Validation (`shared/input/`)

- `validators.js`:
  - `ok(value, warnings)`, `fail(error, field)`
  - `parseNumberArray(raw, options)` — Supports `[1, 2, 3]`, `1, 2, 3`, `1 2 3`; validates length, bounds, integer constraint, duplicates, sorted requirement.
  - `parseSingleNumber(raw, options)` — Finite/integer/range validation.
  - `parseStringTokens(raw, options)` — Comma/whitespace token parsing.
  - `parseGraphInput(raw, options)` — Parses edge lists (`A-B`, `A->B:5`, weighted/directed/undirected) into `{ nodes, edges }` with cycle/self-loop/limit options.
- `presets.js`:
  - `generatePresetArray(kind, length, options)` — Generates canonical edge-case arrays (`sorted`, `reverse`, `nearly-sorted`, `duplicates`, `all-equal`, `single`, `empty`, `negatives`, `random`).
- `input-bar.js`:
  - `createInputBar(container, config)` — Renders field inputs, presets selector, Randomize button, Apply button, and accessible `role="alert"` error message area without clobbering active state on invalid input.

---

## 5. Interaction (`shared/interaction/`)

- `controls.js` — `createPlaybackControls(container, player, options)` (Restart, Back, Play/Pause, Forward, End, timeline slider, speed selector, step readout).
- `keyboard.js` — `bindKeyboardShortcuts(player, handlers)` (automatically skips active `<input>`/`<select>`/`<textarea>` focus).
- `theme.js` — `createThemeManager(options)` (light/dark toggle + `prefers-reduced-motion` watcher + safe storage).

---

## 6. Educational (`shared/educational/`)

- `trace-builder.js`:
  - `createTraceBuilder(config)` → `{ step(payload), setMeta(meta), build(), count() }`.
  - Deep-clones state snapshots, auto-computes `changedVars`, validates required fields, enforces `maxSteps`.
- `code-panel.js` — `createCodePanel(container, { title, defaultLanguage, languages })` with built-in JS/Python/C++/Java syntax highlighting, segmented language tabs, `lineMap` remapping, `.dsa-code-glider`, `highlight(lineOrLines, annotations)`, `setLanguage(lang)`, and `clear()`.
- `explanation-panel.js` — `createExplanationPanel(container)` with `renderStep(step)` (`phase`, `operation`, `what`, `why`, `next`).
- `variables-panel.js` — `createVariablesPanel(container)` with `render(variables, changedVars, metrics)`.

---

## 7. Visual Components (`shared/components/`)

- `shell.js` — `createAnimationShell(root, config)` — Complete responsive editorial workspace layout wiring header (with theme toggle), stage, cohesive hairline-divided educational inspector, transport bar, input bar, automatic `prefers-reduced-motion`, and `?` shortcuts help modal.
- `legend.js` — `createLegend(container, items)` — Semantic color + badge key.
- `array-view.js` — `createArrayView(container, options)` — Reusable array renderer supporting both `'cells'` and `'bars'` display modes, index labels, memory address subtitles, pointer badges, comparison brackets, and FLIP swap motion.
- `graph-primitives.js` — Precision SVG helpers (`createSvgCanvas`, `ensureArrowMarkers`, `createNodeGroup`, `createEdgeGroup`, `computeClippedLine`, `createMemoryCell`).
- `tooltip.js` — `attachTooltip(target, getText)` — Viewport-clamped accessible tooltip.
- `status-banner.js` — `createStatusBanner(container)` — Concise completion/status callout.
