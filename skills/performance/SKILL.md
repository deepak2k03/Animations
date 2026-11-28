---
name: performance
description: >-
  Ensures 60fps smooth rendering, transform/opacity compositing, zero layout thrashing, idle RAF shutdown, and leak-free lifecycle management. Use when implementing renderers, tweens, SVG/Canvas updates, or shared engine loops.
---

# Performance Skill

Use this skill when building renderers, animations, and interaction loops so every visualization feels effortless on desktop, laptop, and mobile devices.

## Rendering & Motion Rules

1. **Composite-Only CSS Animations**:
   - Animate `transform` (`translate3d`, `scale`) and `opacity` whenever moving array elements, pointers, or nodes.
   - **NEVER** animate layout properties (`width`, `height`, `top`, `left`, `margin`, `padding`) on large frames.
2. **Avoid Layout Thrashing**:
   - Batch DOM reads (`getBoundingClientRect()`) BEFORE DOM writes (`style.transform = ...`), as implemented in `shared/animation/tween.js` (`capturePositions` → mutate → `playFlip`).
   - Never call `getBoundingClientRect()` inside a tight per-element write loop.
3. **Zero Idle Loops**:
   - `TimelinePlayer` and `TweenRunner` MUST stop `requestAnimationFrame` immediately when paused, completed, cancelled, or idle.
   - Never run an infinite background `requestAnimationFrame` ticker unless actively playing a live Canvas simulation.
4. **SVG vs. Canvas Thresholds**:
   - Reuse existing DOM/SVG nodes via keyed reconciliation (`data-key` / `Map<id, element>`) when updating large arrays or graphs instead of tearing down and rebuilding hundreds of nodes on every step when stable keying is practical.
   - Switch to `<canvas>` + DPR scaling (`ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`) when rendering dense grids or graphs exceeding ~120 nodes.
5. **Memory & Listener Cleanup**:
   - Register cleanup handlers cleanly and cancel pending timers/RAF handles on `destroy()` or dataset re-initialization.
   - Bound trace step counts (`maxSteps` in `TraceBuilder`) and input sizes (`maxLength`) so pathological inputs never allocate unbounded memory or freeze the browser tab.
