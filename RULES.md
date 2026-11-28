# Project Rules & Engineering Standards (`RULES.md`)

This document defines the permanent engineering, architectural, educational, visual, and quality rules for the **Premium DSA Animation Engine**.

---

## 1. Golden Rule: Foundation vs. Animation Creation

1. **Do NOT create an animation unless the user explicitly requests one.**
2. Never create placeholder, sample, or demo animations inside `animations/`.
3. Empty category folders inside `animations/` are preserved only via `.gitkeep` until real animations are requested.

---

## 2. Repository & Folder Conventions

### 2.1 Top-Level Structure

- `shared/` — Reusable CSS tokens/layout, animation engine, input validation, interaction controls, educational components, SVG/DOM primitives, utilities.
- `skills/` — Specialized agent instruction modules (`<skill-name>/SKILL.md`).
- `tools/` — Zero-dependency Node tooling (`build.mjs`, `scaffold.mjs`, `validate.mjs`).
- `tests/` — Automated verification for `shared/` and `tools/`.
- `docs/` — Developer architecture, design system, and shared API manuals.
- `animations/` — Isolated category directories holding requested animations.

### 2.2 Category Taxonomy (`animations/<category>/`)

Allowed category directories:
- `arrays`
- `linked-lists`
- `stacks`
- `queues`
- `trees` (binary trees, BSTs, tries, segment trees)
- `heaps`
- `hash-tables`
- `graphs` (representations & graph algorithms)
- `sorting`
- `searching`
- `recursion`
- `dynamic-programming`
- `backtracking`
- `coding-problems`

### 2.3 Individual Animation Structure (`animations/<category>/<slug>/`)

- Folder `<slug>` must use lowercase `kebab-case` (e.g., `binary-search`, `merge-sort`, `dijkstra-shortest-path`, `lru-cache`).
- Required files inside each animation folder:
  - `index.html` — Compiled, completely self-contained HTML artifact (all CSS, JS, SVG/Canvas inline; zero external HTTP requests; zero `<script type="module" src="...">`; opens directly via `file://`).
  - `src/template.html` — HTML shell markup template.
  - `src/styles.css` — Optional animation-specific styles layered atop `shared/styles/`.
  - `src/algorithm.js` — Pure validation wrapper + model + deterministic `TraceBuilder` step generator (zero DOM/Canvas imports).
  - `src/renderer.js` — Pure view renderer converting a `Step` + transition hint into SVG/Canvas/DOM updates.
  - `src/main.js` — Connects `shared/` shell, input bar, `TimelinePlayer`, `renderer.js`, and educational panels.
  - `tests/algorithm.test.js` — Automated unit tests validating algorithm output, invariants, step transitions, and edge cases.

---

## 3. Architecture & Data-Flow Rules

Every animation MUST separate concerns along this strict pipeline:

```text
USER INPUT
   ↓  (shared/input/validators.js + animation domain validator)
VALIDATION
   ↓  (normalized immutable input payload; invalid input never mutates live state)
DATA MODEL
   ↓  (pure algorithm.js)
ALGORITHM EXECUTION
   ↓  (shared/educational/trace-builder.js)
STATE TRACE GENERATION (Step[])
   ↓  (shared/animation/timeline.js)
VISUALIZATION & ANIMATION (renderer.js + shared/components + shared/animation/tween.js)
```

### Mandatory Pipeline Invariants
1. **Algorithms must be pure**: `generateTrace(input)` takes validated input and returns `{ ok, steps, result, summary, meta }`. It must run identically in Node (`node --test`) and in the browser.
2. **Every step must be self-sufficient**: Scrubbing backward (`Step Backward`) or jumping via the timeline slider (`seek(i)`) must render step `i` identically regardless of the path taken to reach `i`.
3. **Never hardcode visual frames** when the algorithm can compute dynamic states from user input.
4. **Prevent runaway traces**: Enforce bounded input limits and `TraceBuilder` max-step guards so malformed or pathological inputs fail gracefully.

---

## 4. Visual Design Standards

Aim for the restraint and precision of editorial interactive textbooks and world-class developer tools.

### 4.1 Mandatory Prohibitions (Anti-AI-Slop)
- **NO** generic purple/cyan neon gradients or dark cyberpunk glow effects.
- **NO** excessive glassmorphism (`backdrop-filter: blur(...)` stacked across panels).
- **NO** gratuitous 3D transforms, pulsing ambient backgrounds, or bouncing idle decorations.
- **NO** heavy drop shadows or cluttered dashboard cards with redundant borders (never nest bordered boxes inside bordered cards or duplicate the same metric across 3 stage widgets).
- **NO** decorative motion that does not communicate an algorithmic state change.
- **NO** developer debug drawers, raw JSON state inspectors, `?debug=1` panels, or "Inspector" header toggles in animations.
- **NO** unnecessary header chrome (`Motion: On/Off` or `Shortcuts` buttons in the top bar—keep only the Theme toggle; OS `prefers-reduced-motion` and `?` shortcut handling run automatically).

### 4.2 Visual Hierarchy & Above-the-Fold Standard Layout
- **Zero-Scroll Viewport-Fit Desktop Grid (`100dvh`)**: Use the two-column editorial grid in `shared/styles/layout.css` (`grid-template-rows: auto minmax(0, 1fr)` on desktop `> 880px`, collapsing to natural scrollable flow on mobile `<= 880px`) so the entire workspace fits above the fold on standard laptop screens (`1280×720` / `1366×660`+) with zero vertical or horizontal page scrollbars.
- **Left Stage Column (`~61%` width — `.dsa-stage-column`)**:
  1. **Flexible Drafting-Table Stage (`.dsa-stage-card`, `flex: 1 1 auto`)**: Houses the compact `.dsa-stage-toolbar` (concise legend swatches + optional variant/mode tabs on the right) and open `.dsa-stage-canvas` (focal target/budget HUD, primary visualization, and comparison/status bridge strip—never connect target beacons to elements with wires).
  2. **Direct Transport Bar (`.dsa-transport`)**: Mounted directly underneath the stage.
  3. **Compact Input Dock (`.dsa-dock` / `.dsa-input-bar`)**: Tucked directly beneath the transport bar inside the left column (never stretched full-width across the bottom of the screen) so array/input fields remain compact and aligned flush with the inspector.
- **Right Inspector Column (`~39%` width — `.dsa-inspector`)**: Full-height cohesive hairline-divided card stacking fixed-height *Current Step* (`102px` body, human-readable operation pill), fixed-height *State & Variables* (`82px` body, calm at `INIT`), and flex-grow *Gliding Code* (`flex: 1 1 auto; min-height: 220px`) with `JS` / `Python` / `C++` / `Java` tabs so short algorithms stay completely visible without scrolling.
- **Custom Editorial Dropdowns**: Always use `shared/components/dropdown.js` (`createDropdown`) for selects (Presets, Speed, etc.) with auto upward/downward placement—never raw native OS `<select>` popups.
- **Semantic Color System**: Use tokens from `shared/styles/tokens.css` (`--state-idle`, `--state-active`, `--state-compare`, `--state-mutate`, `--state-target`, `--state-done`, `--state-muted`). Keep white text (`#ffffff`) on solid semantic pointer badges in both light and dark modes.
- **Dual Visual Encoding**: Never rely on color alone. Pair state colors with distinct border weights, badges, pointer tags, comparison brackets, or labels.
- **Tabular Numerals**: Always use `font-variant-numeric: tabular-nums` for array values, indices, step numbers, variable values, and memory addresses so numbers never jitter when updating.

---

## 5. Motion Design & Smooth Code Tracking Rules

Animations must feel like **smooth motion graphics**, never choppy frame-by-frame slideshows. Motion exists to clarify **what changed, where it moved, and why**:
- **Persistent Keyed DOM / SVG Reconciliation (No Destructive Per-Step Redraws)**: Renderers MUST preserve mounted element instances across steps of the same dataset (keyed by item/node/pointer ID) and update `data-state`, attributes, and `transform` in place. Never wipe and rebuild the stage container (`clearElement`) on every step, or CSS/WAAPI transitions will be killed and elements will hard-cut.
- **Gliding Pointers & Contracting Range Brackets**: Pointers (`low`, `high`, `mid`, `i`, `j`, `curr`) and active-window brackets MUST physically glide (`translate3d`) across elements via persistent overlay layers (`shared/components/array-view.js` / persistent SVG groups) with staggered offset tiers when sharing an index.
- **Spatial Depth & Focal Hierarchy**: Gently elevate active/compared elements (`translateY` / `scale`) while receding eliminated/muted items (`opacity` + slight scale-down) so focus reads naturally in depth alongside semantic color.
- **Smooth Gliding Code Tracking & Multi-Language Support**: Synchronized code panels MUST use the floating highlight rail (`dsa-code-glider` in `shared/educational/code-panel.js`) with editorial syntax highlighting, smooth scrolling, and inline runtime annotations—never abrupt per-row class flashes alone. Where algorithm code is shown, provide idiomatic implementations across **JavaScript, Python, C++, and Java** (`languages` map with `lineMap` if needed) so learners can follow in their preferred language.
- **Persistent Variable Chips & Stage Bridges**: Keep watched variable chips (`variables-panel.js`) and stage comparison/status bridges mounted across steps so value updates transition without UI flicker.
- **Zero Layout-Shift Stage & Inspector Geometry**: Never allow per-step text length, variable chip wrapping, optional `Next:` lines, hidden bridge rows (`display: none`), or inline code-note badges to resize the visual stage or shift the code panel up/down between steps. Reserve steady `height` / `min-height` on desktop panels, use `visibility: hidden` instead of `display: none` when toggling stage callouts, and keep inline `.dsa-code-note` badges concise (`max-width` + ellipsis).
- **Spatial Continuity & FLIP**: Swaps, insertions, shifts, and pointer hops must move continuously (via `playFlip` or interpolated coordinates) rather than teleporting instantaneously (except under `prefers-reduced-motion`).
- **Timing Discipline**: Micro transitions `160–220ms`, core glide/focus steps `380–460ms` (within ~`950ms` default step cadence so transitions finish and dwell readably), structural mutations `480–560ms`, scaled cleanly by playback speed (`0.25×` to `4×`).
- **Cancellation Safety**: Rapidly clicking Step Forward/Backward, scrubbing the timeline, or changing input must immediately cancel in-flight tweens without corrupting DOM/SVG coordinates.

---

## 6. Algorithm Correctness Rules

1. The visualization must never imply an operation that the real algorithm does not perform (e.g., never show two comparisons merged if two sequential comparisons occur; never mutate an array element visually before the write step).
2. Loop invariants, boundary indices (`low`, `mid`, `high`, `i`, `j`), recursion frames, and pointer targets (`null` vs node address) must stay 100% consistent between:
   - the visual stage,
   - the highlighted code line,
   - the live variable watch table, and
   - the textual What/Why/Next explanation.
3. All edge cases must be handled explicitly and tested:
   - Empty input (where permitted) or minimum valid input
   - Single element
   - Duplicate values
   - Already sorted & reverse sorted inputs
   - Boundary values (negative numbers, zero, large integers, target missing / target at boundaries)
   - Maximum allowed input length (UI stays readable and responsive)
   - Invalid input (rejected cleanly with an inline error banner; current visualization remains intact)

---

## 7. Interaction, Accessibility & Performance

### 7.1 Custom Input & Controls
- Every algorithm where user input is meaningful MUST accept custom input + offer curated edge-case presets + deterministic Randomize (seeded via `shared/utilities/prng.js`).
- Transport controls MUST provide: Restart, Step Backward, Play/Pause, Step Forward, Jump to End, Timeline Scrubber, and Speed Selector (`0.25×`, `0.5×`, `1×`, `1.5×`, `2×`, `4×`).
- Keyboard shortcuts: `Space` (Play/Pause), `ArrowRight`/`ArrowLeft` (Step), `Home` (Restart), `End` (Jump to End), `?` (Help).

### 7.2 Accessibility
- Contrast ratio ≥ 4.5:1 for normal text and ≥ 3:1 for graphics/borders in both light and dark themes.
- Full keyboard operability with visible `:focus-visible` focus rings.
- Respect `prefers-reduced-motion: reduce` automatically via CSS media queries and `createThemeManager()` (do not clutter the top header with a manual Motion toggle button).
- Screen-reader labels (`aria-label`, `aria-live="polite"`, `role="alert"` on validation errors).

### 7.3 Performance
- Prefer `transform` and `opacity` transitions; avoid animating `width`, `height`, `top`, `left`, or triggering forced synchronous layout inside loops.
- Zero continuous `requestAnimationFrame` loops when paused or idle.
- Use SVG for discrete structural visualizations (arrays, trees, linked lists, graphs ≤ ~120 nodes); use Canvas for dense pixel/matrix/large-scale animations.

### 7.4 No Developer Debug Inspector in Animations
- **Do NOT include any developer inspector, debug drawer, raw JSON state dump, or `?debug=1` UI toggle** in future animations or the shared UI shell. Keep interfaces dedicated exclusively to learners; verify trace correctness and invariants via automated Node tests (`node --test`).

---

## 8. Standard Reusable Stack & Verification Gate

Every future animation MUST build on the workspace's established zero-dependency stack:
- **Shell & Layout**: `shared/components/shell.js` (`createAnimationShell`), `shared/styles/tokens.css`, `shared/styles/layout.css`, `shared/styles/components.css`.
- **Stage & Motion Primitives**: `shared/components/array-view.js` (`createArrayView` with keyed cells/bars, 60fps range spotlight bracket, stacked/boundary-aware gliding pointers, auto-pan), `shared/components/graph-primitives.js`, `shared/animation/tween.js` (`createTweenRunner`), `shared/animation/easing.js` (`easings`, `lerp`, `createSpringEasing`, `springs`), `shared/animation/flip.js` (`playFlip`), `shared/animation/timeline.js` (`createTimelinePlayer`).
- **Educational Panels**: `shared/educational/trace-builder.js` (`createTraceBuilder`), `shared/educational/explanation-panel.js` (`OPERATION_LABELS` human-readable pills + concise What/Why/Next), `shared/educational/variables-panel.js`, `shared/educational/code-panel.js` (`dsa-code-glider`, multi-language `JS`/`Python`/`C++`/`Java` tabs with `lineMap` and `setProgram()`).
- **Inputs & Controls**: `shared/input/input-bar.js` (`createInputBar`), `shared/input/validators.js`, `shared/input/presets.js`, `shared/components/dropdown.js` (`createDropdown`), `shared/interaction/controls.js`, `shared/interaction/keyboard.js`, `shared/interaction/theme.js`, `shared/utilities/prng.js` (`createSeededRng`).
- **Testing & Real-Browser QA**: Deterministic Node unit + standalone `file://` tests in `animations/<category>/<slug>/tests/`, plus Playwright real-Chrome QA (`tests/browser-qa.test.js`) verifying offline execution, multi-frame RAF interpolation, zero layout shift, pointer geometry, mobile responsiveness (`375px`), and `prefers-reduced-motion`.

- Keep `shared/` and `src/` strictly modular, zero external runtime dependencies, no magic numbers, no dead code, JSDoc comments on public APIs and non-obvious logic.
- Before considering any animation or shared change complete:
  1. Build self-contained output (`npm run build` / `npm run build:all`).
  2. Run `npm run check` (`validate.mjs` + `node --test`).
  3. Run `npm test` (full suite including animation tests and Playwright browser QA).
  4. Confirm zero failing tests, zero stale builds, and zero external network dependencies inside `index.html`.
