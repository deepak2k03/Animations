---
name: visual-design
description: >-
  Enforces editorial visual craft, design token discipline, hierarchy, and anti-AI-slop standards. Use when designing layouts, color semantics, typography, or visual primitives for any animation or shared/styles/.
---

# Visual Design Skill

Use this skill when designing the visual presentation, layout proportions, typography, spacing, and semantic color usage of any visualization.

## Editorial Visual Philosophy

Design every visualization as if it belongs in a flagship interactive computer science textbook or precision developer tool—restrained, legible, intentional, and free of decorative clutter.

### Explicit Anti-Patterns (Strictly Forbidden)

- Generic purple/cyan neon gradients or dark "cyberpunk" glows.
- Excessive glassmorphism (`backdrop-filter: blur`) or translucent floating cards everywhere.
- Heavy multi-layered drop shadows, beveled glossy buttons, or gratuitous 3D CSS transforms.
- Pulsing ambient rings, decorative background grids/particles, or ornamental icons that explain nothing.
- Template dashboard bloat: never scatter nested bordered cards inside the stage or repeat the same target/window value across multiple boxes.
- Developer debug drawers, raw JSON inspector panels, or "Inspector" toggles in user-facing animations.
- Noisy `INIT` highlights: never light up all initial variable chips as "changed" on Step 0 before any mutation occurs.

## Spatial Hierarchy & Standard Zero-Scroll Layout

- **Viewport-Fit Desktop Grid (`100dvh`)**: Use the two-column layout in `shared/styles/layout.css` (`grid-template-rows: auto minmax(0, 1fr)` on desktop `> 880px`) so the entire application fits above the fold on standard laptop screens (`1280×720` / `1366×660`+) with zero page scrollbars, collapsing to a natural vertical stack on mobile (`<= 880px`).
- **Left Stage Column (`~61%` — `.dsa-stage-column`)**:
  - **Flexible Stage Card (`.dsa-stage-card`, `flex: 1 1 auto`)**: Houses `.dsa-stage-toolbar` (short legend labels + optional variant tabs on the right) and the open drafting-table `.dsa-stage-canvas` (focal target/budget HUD, primary visualization, and comparison/status bridge strip).
  - **Direct Transport Bar (`.dsa-transport`)**: Mounted directly beneath the stage.
  - **Compact Input Dock (`.dsa-dock`)**: Tucked directly beneath `.dsa-transport` inside the left column (never stretched full-width across the bottom of the screen) so inputs stay compact and aligned with the stage.
- **Right Cohesive Hairline Inspector (`~39%` — `.dsa-inspector`)**: Full-height unified card stacking fixed-height *Current Step*, fixed-height *State & Variables*, and flex-grow *Gliding Code* (`flex: 1 1 auto`) separated by `1px` hairlines so typical algorithms show all lines without clipping or scrolling.
- **Custom Editorial Dropdowns**: Use `shared/components/dropdown.js` (`createDropdown`) for all select menus so popups match theme tokens, roundness, and auto-flip upward near the bottom edge.

## Semantic Color Discipline

Always use `shared/styles/tokens.css` custom properties rather than ad-hoc hex values:

- `--state-idle` — Default unvisited/inactive state
- `--state-active` — Current cursor / active frame / pointer focus (cobalt)
- `--state-compare` — Elements actively being compared (amber)
- `--state-mutate` — Swapping, writing, inserting, splitting, deleting (vermilion/coral)
- `--state-target` — Pivot, search target, root, or sentinel (violet)
- `--state-done` — Sorted, matched, visited, or invariant verified (sage/emerald)
- `--state-muted` — Eliminated search space or discarded branch (low contrast + dashed edge)

### Dual Encoding & Motion-Graphic Clarity Rule

Never use color alone to convey algorithmic meaning. Pair semantic fills with:
- Border thickness/style changes (`2px solid` vs `1px dashed`),
- Spatial depth cues (subtle `translateY` elevation for active/compared targets vs `scale(0.94)` recession for muted/eliminated elements),
- Gliding pointer arrows/tags (`low`, `mid`, `high`, `curr`) and sliding range brackets,
- Persistent comparison bridges (`<`, `>`, `===`) or checkmarks (`✓`).

## Typography & Alignment

- Use `font-variant-numeric: tabular-nums` (`--font-mono`) for all cell values, indices, memory addresses, step counters, and variables so numbers remain rock-steady across updates.
- Support both light mode (default paper/ink) and dark mode (`[data-theme="dark"]`) cleanly via semantic tokens.
