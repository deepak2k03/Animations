---
name: motion-design
description: >-
  Guides meaningful motion choreography, timing, easing, spatial continuity, and transition cancellation. Use when designing swaps, pointer movements, insertions, deletions, tree/graph transitions, or updating shared/animation/.
---

# Motion Design Skill

Use this skill when choreographing transitions between algorithmic steps so that motion itself teaches the underlying mechanics.

## Core Principle: Smooth Motion-Graphic Continuity

Animations must look and feel like **intentional motion graphics**, never choppy frame-by-frame slide decks. Every visual element should glide smoothly into its new state so motion itself teaches the underlying mechanics:
- **Where did it come from and where is it going?** (swaps, shifts, heapify percolations, rotations)
- **Which pointer moved?** (sliding window bounds, linked-list traversal pointers, binary search `low/mid/high`)
- **How did the active search space or problem size change?** (contracting range brackets, proportional halving meters)
- **What entered, matched, or got eliminated?** (push/pop, comparison bridges, focal elevation vs muted recession)

## Mandatory Persistent-Element Motion Rules

1. **Never Wipe & Rebuild Stage DOM/SVG Per Step**:
   - Keep array cells, SVG graph/tree nodes, edges, and comparison bridges mounted persistently via keyed reconciliation (`slotRefs` in `shared/components/array-view.js` or `Map<id, SVGElement>` in custom renderers).
   - Destroying and recreating elements (`clearElement`) on every step kills CSS/WAAPI transitions and creates jarring hard cuts.
2. **Gliding Pointers & Range Brackets**:
   - Render pointers (`low`, `high`, `mid`, `i`, `j`, `curr`) as persistent overlay markers positioned with GPU-composited `transform: translate3d(x, y, 0)` so they glide smoothly across indices with staggered tiers on shared targets.
   - Use persistent contracting brackets (`range: { start, end }` in `array-view.js`) and proportional progress meters to show intervals shrinking or sliding continuously.
3. **Spatial Depth Through Focal Lift & Recession**:
   - Gently elevate active/compared items (`translateY(-4px to -7px)` / subtle `scale(1.03)`) while gently receding eliminated/muted items (`scale(0.94)` + reduced opacity) so learners perceive focus in depth without flashy glow effects.
4. **Swaps (Arrays / Heaps)**:
   - Use **FLIP (`capturePositions` + `playFlip` in `shared/animation/tween.js`)** with opposing vertical arcs (`±arcY`) so swapped values visibly cross paths smoothly.
5. **Linked List / Tree Rewiring**:
   - Highlight the target reference slot first, interpolate SVG edge coordinates smoothly to the new target node, and fade unused nodes cleanly before removal.
6. **Zero Layout-Shift Geometry Across Steps**:
   - Stepping forward or backward MUST NEVER cause the stage area, array vertical baseline, or code tracking panel to expand or shrink.
   - Reserve steady desktop heights for the explanation and variable panels, keep optional stage comparison rows reserved with `visibility: hidden` instead of `display: none`, and cap inline code annotations cleanly so horizontal scrollbars never flicker on and off.

## Timing & Pacing Scale

Scale all durations by `1 / speed` and collapse to `0ms` under reduced motion:

| Transition Category | Base Duration | Easing |
| :--- | :--- | :--- |
| Micro focus / narration fade / var chip | `180ms` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Pointer glide / range bracket / code glider / comparison | `420ms` (inside `950ms` step dwell) | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Structural mutation (swap, shift, insert, rotate) | `520ms` | `cubic-bezier(0.34, 1.35, 0.64, 1)` or `easeInOutCubic` |
| Settle dwell after motion finishes | `~450–530ms` before next auto-step | — |

## Rapid Interaction & Scrubbing Safety

- Stepping rapidly (`ArrowRight` held) or dragging the timeline scrubber MUST immediately cancel active tweens (`tweenRunner.cancelAll()`) and snap to the target step state cleanly without leftover transforms or orphaned callbacks.
- Backward stepping (`Step Back`) should snap or reverse cleanly without replaying misleading forward-only swap flourishes.
