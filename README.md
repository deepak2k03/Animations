# Premium DSA Animation Engine

A reusable, zero-dependency engineering foundation for building **interactive, deterministic, educational Data Structures, Algorithms, and Coding-Problem animations**.

> **Status**: Project foundation initialized (`animations/` intentionally contains no animations yet until explicitly requested).

---

## Philosophy

Complex programming concepts become intuitive when **visual motion directly encodes algorithmic state changes**—not static diagrams, and not decorative UI effects.

Every animation built on this engine prioritizes:

1. **Clarity** — Synchronized visualization, code line highlight, live variable watch, and *What / Why / Next* narration.
2. **Correctness** — Algorithms execute purely into deterministic, immutable state traces (`Step[]`) before rendering.
3. **Custom Input** — Learners test their own arrays, targets, graphs, and edge cases alongside curated presets and reproducible seeded randomization.
4. **Self-Contained Delivery** — Each animation compiles into **one standalone `index.html`** file that runs directly from `file://` in any modern browser with zero backend or external network requests.
5. **Editorial Craft** — Restrained typography, semantic contrast-verified color + shape cues, spatial continuity, and full keyboard & reduced-motion support.

---

## Project Architecture

```text
/
├── AGENTS.md                  # Agent guardrails & mandatory 5-step creation workflow
├── RULES.md                   # Permanent architecture, design, correctness & QA standards
├── README.md                  # Developer guide (this file)
├── package.json               # Build, scaffold, validation, and test commands
├── .agents/
│   └── skills.json            # Registers root skills/ for automatic agent discovery
│
├── docs/                      # Detailed reference manuals
│   ├── architecture.md        # Pipeline architecture & zero-dependency bundling design
│   ├── shared-api.md          # Reference for shared/ modules and contracts
│   ├── authoring-guide.md     # How to create a new animation step-by-step
│   └── design-system.md       # Editorial visual tokens, layout & motion rules
│
├── skills/                    # Agent instruction skills (activated per task)
│   ├── animation-engineering/
│   ├── visual-design/
│   ├── motion-design/
│   ├── educational-visualization/
│   ├── algorithm-accuracy/
│   ├── interaction-design/
│   ├── accessibility/
│   ├── performance/
│   └── quality-assurance/
│
├── shared/                    # Reusable foundation (no duplication per animation)
│   ├── styles/                # Editorial design tokens, responsive layout & components CSS
│   ├── utilities/             # DOM/SVG helpers, formatting, seeded PRNG, event emitter
│   ├── animation/             # Deterministic TimelinePlayer, easing, FLIP/RAF tweens, queue
│   ├── input/                 # Pure validators, edge-case presets & accessible input bar
│   ├── interaction/           # Playback transport, keyboard shortcuts & theme manager
│   ├── educational/           # TraceBuilder, synchronized CodePanel, Explanation & Vars panels
│   └── components/            # Editorial workspace shell, legend, array view, graph SVG primitives
│
├── tools/                     # Pure Node (>=20) CLI utilities (zero external dependencies)
│   ├── lib/bundle-esm.mjs     # Lexer-aware ES module + CSS bundler for standalone HTML
│   ├── build.mjs              # Compiles src/ + shared/ into standalone index.html
│   ├── scaffold.mjs           # Generates a clean animation folder from template
│   └── validate.mjs           # Validates skills, shared modules, builds & constraints
│
├── tests/                     # Automated test suite for shared/ and tools/
│
└── animations/                # Isolated category directories (populated on explicit request)
    ├── arrays/
    ├── linked-lists/
    ├── stacks/
    ├── queues/
    ├── trees/
    ├── heaps/
    ├── hash-tables/
    ├── graphs/
    ├── sorting/
    ├── searching/
    ├── recursion/
    ├── dynamic-programming/
    ├── backtracking/
    └── coding-problems/
```

---

## How Shared Code & Standalone HTML Work Together

Modern browsers block ES module imports (`<script type="module" src="...">`) when opening an HTML file directly via `file://` due to CORS restrictions. To avoid duplicating engine code across animations while keeping every deliverable **100% openable directly from disk**:

1. **Author modularly** inside `animations/<category>/<slug>/src/` using standard ES modules (`import { ... } from '../../../../shared/...'`) and `@import` CSS files.
2. **Test algorithms directly in Node** via `node --test`, because `src/algorithm.js` and `shared/` core modules are pure JS without browser side effects.
3. **Compile into one self-contained `index.html`** with `npm run build` (`tools/build.mjs`), which resolves and bundles all imported `shared/` CSS + JS inline with zero external requests.

See [docs/architecture.md](file:///e:/Animations/docs/architecture.md) for details.

---

## Quick Commands

| Command | Purpose |
| :--- | :--- |
| `npm run check` | Run repo-wide structural validation and full automated test suite |
| `npm test` | Run all unit tests (`tests/*.test.js` and `animations/*/*/tests/*.test.js`) |
| `npm run validate` | Verify skills, docs, `shared/` modules, standalone HTML integrity, and build freshness |
| `npm run build -- animations/<cat>/<slug>` | Bundle a specific animation's `src/` + `shared/` into standalone `index.html` |
| `npm run build:all` | Rebuild every animation in `animations/` |
| `npm run build:check` | Fail if any animation's `index.html` is out of date with `src/` or `shared/` |
| `npm run scaffold -- <category> <slug> "<Title>"` | Scaffold a new isolated animation folder (only when creating an animation) |

---

## Documentation Index

- [Architecture & Bundling](file:///e:/Animations/docs/architecture.md)
- [Shared Foundation API](file:///e:/Animations/docs/shared-api.md)
- [Animation Authoring Guide](file:///e:/Animations/docs/authoring-guide.md)
- [Visual & Motion Design System](file:///e:/Animations/docs/design-system.md)
- [Project Rules](file:///e:/Animations/RULES.md)
- [Agent Directives](file:///e:/Animations/AGENTS.md)
