# Architecture & Execution Model

## 1. Deterministic Trace-Driven Pipeline

Every animation in this workspace adheres strictly to a unidirectional pipeline:

```text
User Input (text, graph spec, target, preset, or seeded randomize)
   │
   ▼  shared/input/validators.js + animation validateInput()
Validated Domain Input  ──(on error)──▶  Inline Alert (existing stage untouched)
   │
   ▼  src/algorithm.js (pure JS, zero DOM/Canvas imports)
TraceBuilder -> Immutable Step[] Trace + Summary + Result
   │
   ▼  shared/animation/timeline.js (TimelinePlayer)
Step Emission (play / pause / stepForward / stepBackward / seek / speed)
   │
   ├──▶ src/renderer.js (SVG / Canvas / FLIP DOM stage updates)
   ├──▶ shared/educational/explanation-panel.js (What / Why / Next)
   ├──▶ shared/educational/code-panel.js (Gliding active line highlight + annotation)
   └──▶ shared/educational/variables-panel.js (Watched vars + diff highlight)
```

### Why Pure Trace Generation?

1. **Guaranteed Backward Stepping & Scrubbing**: Because every `Step` contains a complete snapshot of the state plus transition metadata, `stepBackward()` and jumping from step `20` to step `3` produce exact, deterministic states without needing fragile inverse-mutation logic.
2. **Headless Unit Testing**: `src/algorithm.js` runs directly in Node (`node --test`), enabling exhaustive assertion of algorithm invariants, comparison counts, boundary indices, and edge cases without launching a browser.
3. **Educational Synchronization**: Code line numbers, variable values, visual highlights, and explanations are produced atomically inside the same `trace.step(...)` call, preventing visual/code desynchronization.

---

## 2. Standalone Compilation (`src/` + `shared/` → `index.html`)

### Why We Bundle Into One HTML File

Opening an HTML file directly via `file:///.../index.html` triggers browser CORS security errors on `<script type="module" src="...">`. Simultaneously, copying shared engine code into each animation creates maintenance drift.

Our zero-dependency bundler (`tools/lib/bundle-esm.mjs`) bridges both constraints:

1. **CSS Resolution**: Recursively expands `@import` statements inside `src/styles.css` and `shared/styles/*.css` (deduplicating repeated imports such as `tokens.css`), emitting clean inline `<style>` in `index.html`.
2. **ESM Resolution**: Parses `src/main.js` and its static ES module dependency graph across `shared/`, topologically sorts modules, strips/transforms `import` & `export` syntax cleanly using a lexer-aware parser (ignoring comments, strings, regexes, and template literals), wraps each module in a private scope factory `__dsaDefine`, and emits one synchronous inline `<script>` inside `index.html`.
3. **Offline Portability**: The resulting `animations/<category>/<slug>/index.html` has zero external script/CSS/font dependencies and runs identically over `file://` or `http://`.

---

## 3. Choosing SVG vs. Canvas vs. HTML+FLIP

| Structure Type | Recommended Medium | Rationale |
| :--- | :--- | :--- |
| Arrays, Stacks, Queues (≤ ~32 items) | **HTML/CSS + FLIP** (`shared/components/array-view.js`) or **SVG** | Crisp typography, native accessibility attributes, effortless FLIP swap arcs/slides via `transform`. |
| Linked Lists, Trees, BSTs, Heaps, Tries, Graphs (≤ ~100 nodes) | **SVG** (`shared/components/graph-primitives.js`) | Infinite sharpness at any zoom, precise perimeter-clipped arrows, CSS `transform` transitions, accessible ARIA labeling per node. |
| Recursion Trees / DP Tables | **SVG** (trees) or **HTML Grid / SVG** (DP matrices) | Crisp tabular cell alignments, dependency arrows between subproblems, clear hover inspection. |
| Large Graphs (>150 nodes), Dense Grids / Pathfinding / Pixel Simulations | **Canvas (`<canvas>`)** + DPR scaling + `TweenRunner` | Avoids thousands of DOM nodes while maintaining smooth 60fps RAF transitions. |

For hybrid visuals (e.g., an array + pointer tree, or a DP matrix + call stack), compose cleanly inside the stage container while routing every update through `TimelinePlayer` events.
