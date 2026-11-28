---
name: animation-engineering
description: >-
  Architects deterministic animation state traces, timeline playback, SVG/Canvas/DOM rendering, and self-contained HTML bundling. Use when designing or implementing any animation's internal architecture or extending shared/animation/.
---

# Animation Engineering Skill

Use this skill when structuring an animation's state model, timeline playback, rendering medium, and standalone build integration.

## Architectural Contract

Every animation MUST obey the unidirectional trace pipeline:

```text
Raw Input → validateInput() → Data Model → generateTrace() → Step[] → TimelinePlayer → Renderer & Educational Panels
```

### Mandatory Separation Rules

1. **Pure Algorithm Layer (`src/algorithm.js`)**:
   - Zero imports from `document`, `window`, SVG, or Canvas APIs.
   - Must execute cleanly in Node (`node --test`).
   - Uses `createTraceBuilder()` from `shared/educational/trace-builder.js` to produce self-contained immutable `Step` objects.
2. **Idempotent, Keyed Motion View Layer (`src/renderer.js`)**:
   - Calling `renderer.render(step, context)` for ANY step index (forward, backward, or seek) must render the complete, exact visual state of `step.state`, `step.highlights`, and `step.pointers`.
   - **Preserve DOM/SVG nodes via keyed reconciliation** (`shared/components/array-view.js` or custom `Map<id, Element>` pools) instead of destroying and recreating nodes on every step—this ensures smooth CSS/WAAPI transitions, gliding pointers, and ResizeObserver responsiveness.
   - Never rely on side-effect mutations accumulated from prior steps as the sole source of truth.
3. **Standalone Deliverable (`index.html`)**:
   - Author modularly in `src/` importing from `shared/`.
   - Always compile via `npm run build -- animations/<category>/<slug>` so `index.html` runs standalone over `file://` with zero external requests or `<script type="module" src>`.

## Selecting the Rendering Medium

- **1D Arrays, Stacks, Queues (≤ 32 items)**: Use `shared/components/array-view.js` with HTML+CSS+FLIP (`playFlip`) or SVG.
- **Linked Lists, Trees, Heaps, Hash Tables, Graphs (≤ 120 nodes)**: Use SVG via `shared/components/graph-primitives.js` and `viewBox` scaling for infinite sharpness and responsive fit.
- **Large Matrices, Pathfinding Grids, Particle/Graph Layouts (> 150 nodes)**: Use `<canvas>` with `devicePixelRatio` scaling and `createTweenRunner()` from `shared/animation/tween.js`.

## Step Object Design

Each step emitted via `TraceBuilder` should represent **one meaningful conceptual transition**:
- `phase`: `'init' | 'inspect' | 'compare' | 'mutate' | 'recurse' | 'backtrack' | 'complete'`
- `operation`: Uppercase machine-readable opcode (e.g. `'COMPARE'`, `'SWAP'`, `'MOVE_POINTER'`)
- `codeLine`: 1-based line number (or array of lines) matching `CODE_LINES`
- `variables`: Flat key/value object of all watched variables at this exact moment
- `highlights`: Map of element IDs/indices to semantic tokens (`'active' | 'compare' | 'mutate' | 'target' | 'done' | 'muted'`)
- `pointers`: Array of `{ name, target, label, tone }`
- `state`: Complete immutable snapshot of the data structure
- `transition`: `{ type, durationMs, payload }` guiding smooth visual continuity
- `explanation`: `{ what, why, next }`

## Standard Workspace Stack

Use the established `shared/` modules rather than reimplementing UI or motion plumbing:
- **Shell & Layout**: `createAnimationShell` (`shared/components/shell.js`) — mounts the viewport-fit two-column layout (`.dsa-stage-column` with Stage + Transport + Input Dock on the left, full-height `.dsa-inspector` on the right).
- **Motion & Easing**: `createTweenRunner` (`shared/animation/tween.js`), `easings` / `lerp` / `createSpringEasing` / `springs` (`shared/animation/easing.js`), `playFlip` (`shared/animation/flip.js`), `createTimelinePlayer` (`shared/animation/timeline.js`).
- **Controls & Inputs**: `createInputBar` (`shared/input/input-bar.js`), `createDropdown` (`shared/components/dropdown.js`), `createPlaybackControls` (`shared/interaction/controls.js`), `createSeededRng` (`shared/utilities/prng.js`).
- **Educational Panels**: `createTraceBuilder` (`shared/educational/trace-builder.js`), `createCodePanel` (`shared/educational/code-panel.js` with `JS`/`Python`/`C++`/`Java` tabs, `lineMap`, and `setProgram()`), `createExplanationPanel`, `createVariablesPanel`.
- **Verification**: Node unit + `file://` standalone tests in `animations/<category>/<slug>/tests/`, plus Playwright real-Chrome QA (`tests/browser-qa.test.js`).

## Guardrails

- Enforce upper bounds on input size and `maxSteps` inside `TraceBuilder` to prevent UI lockups.
- Cancel all active `TweenRunner` / `AnimationQueue` animations immediately when `seek()`, `restart()`, `stepBackward()`, or new input application occurs.
- Never create an animation unless the user explicitly requested it.
