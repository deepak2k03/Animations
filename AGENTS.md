# AGENTS.md — Workspace Directives for DSA Animation Engine

This workspace is an educational **Data Structures, Algorithms, and Coding-Problem Animation Engine**. Every contribution here prioritizes clarity, algorithmic accuracy, interactive custom input, smooth meaningful motion, and editorial visual restraint.

## 1. Critical Hard Rule: No Unsolicited Animations

- **NEVER create any DSA, algorithm, coding-problem, or demo animation unless the user explicitly instructs you to create one** (for example: `"Create an animation for Binary Search"`).
- When maintaining or extending `shared/`, `tools/`, `docs/`, or `skills/`, validate changes through headless unit tests in `tests/` (using temporary fixtures in `os.tmpdir()` if testing scaffolding/bundling) rather than adding demo files under `animations/`.

## 2. Mandatory Skills to Consult

Before creating or modifying an animation, read the relevant `SKILL.md` files under `skills/` (discovered automatically via `.agents/skills.json`):

- `skills/animation-engineering/SKILL.md` — State trace pipeline, timeline control, SVG/Canvas/DOM architecture, standalone bundling.
- `skills/visual-design/SKILL.md` — Editorial visual language, design tokens, hierarchy, anti-AI-slop rules.
- `skills/motion-design/SKILL.md` — Meaningful choreography, spatial continuity, FLIP transitions, pacing.
- `skills/educational-visualization/SKILL.md` — What/Why/Next narration, synchronized code lines, variable watches.
- `skills/algorithm-accuracy/SKILL.md` — Invariants, pure trace generation, edge cases, exact operation order.
- `skills/interaction-design/SKILL.md` — Custom user input, validation, presets, playback controls, keyboard shortcuts.
- `skills/accessibility/SKILL.md` — Keyboard navigation, contrast, ARIA live updates, `prefers-reduced-motion`.
- `skills/performance/SKILL.md` — Transform/opacity compositing, zero layout thrashing, idle RAF shutdown.
- `skills/quality-assurance/SKILL.md` — Pre-completion test, build, edge-case, and self-containment verification checklist.

## 3. Architectural Principles

1. **One Conceptual Animation = One Isolated Folder**:
   `animations/<category>/<kebab-case-slug>/` containing:
   - `index.html` — The **100% self-contained compiled deliverable**, openable directly via `file://` in any browser with zero backend or external network requests.
   - `src/` — Clean modular source files (`template.html`, `styles.css`, `algorithm.js`, `renderer.js`, `main.js`) importing from `shared/`.
   - `tests/` — Deterministic Node unit tests (`algorithm.test.js`) covering normal runs and edge cases.
2. **Strict Data-to-Visual Separation**:
   `User Input → Validation → Data Model → Algorithm Execution → State Trace Generation → Visualization → Animation`.
   Never interleave DOM/Canvas mutations inside the algorithm execution loop. Algorithms must be pure functions producing immutable `Step[]` traces via `shared/educational/trace-builder.js`.
3. **Reuse `shared/` First**:
   Never copy-paste playback controls, timeline engines, validators, array/graph primitives, or CSS tokens into an individual animation. Extend `shared/` cleanly when a capability benefits future animations, then build via `npm run build`.
4. **Motion-Graphic Smoothness & Gliding Code Tracking**:
   - **Never wipe & rebuild stage DOM/SVG nodes per step**: use persistent keyed reconciliation (`array-view.js`, keyed SVG `<g>` nodes) so colors, opacity, elevation, FLIP swaps, gliding pointers, and contracting range brackets animate smoothly.
   - **Code tracking must glide**: always use `shared/educational/code-panel.js` (`dsa-code-glider`) with multi-line span highlights and inline value annotations—never choppy per-row hard cuts.
5. **No Developer Inspector / Debug UI**:
   Never include developer debug drawers, JSON state dump panels, `?debug=1` toggles, or "Inspector" header buttons in animations or the shared shell. Keep the UI strictly focused on learners (Stage, *What/Why/Next*, State & Variables, Gliding Code); validate traces via headless Node tests.

## 4. Mandatory 5-Step Animation Creation Workflow

When the user explicitly requests an animation:

1. **Understand**: Clarify the concept, algorithm semantics, input domain, edge cases, outputs, key state transitions, and educational objective.
2. **Design**: Choose visual representation (SVG, Canvas, or persistent keyed DOM+FLIP), spatial layout, motion-graphic cues (gliding pointers, range brackets, focal bridges), step granularity, synchronized code lines, and custom input UX. Do not ask trivial questions if defaults are unambiguous; resolve ambiguity by prioritizing `clarity → correctness → usability → performance → visual polish`.
3. **Implement**: Scaffold with `node tools/scaffold.mjs <category> <slug> "<Title>"`, author pure `src/algorithm.js` + keyed motion `src/renderer.js` + `src/main.js` using `shared/`, and write edge-case tests in `tests/`.
4. **Validate**: Run `npm run build -- animations/<category>/<slug>`, `node --test animations/<category>/<slug>/tests/*.test.js`, and `npm run check`. Verify standalone `index.html` behavior, custom inputs, edge cases, responsiveness, and reduced motion.
5. **Polish**: Audit motion-graphic fluidity (no teleporting pointers, no per-step DOM flicker, smooth gliding code highlight), visual restraint, spacing, timing, and educational clarity; eliminate clutter; rebuild and re-verify before finishing.

## 5. Deep Reference

- Read `RULES.md` for exhaustive engineering, naming, visual, and QA rules.
- Read `README.md` and `docs/` for `shared/` APIs and authoring patterns.
