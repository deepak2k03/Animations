# Visual & Motion Design System

## 1. Aesthetic Direction: Editorial Technical Textbook

Our design inspiration comes from precision engineering manuals, interactive textbooks, and refined developer tools—never decorative AI templates.

- **Light Mode Default**: Warm paper canvas (`#fafaf9`), crisp white stage (`#ffffff`), quiet zinc borders (`#e4e4e7`), deep charcoal ink (`#18181b`).
- **Dark Mode Support**: Deep slate obsidian (`#0f1115`), elevated charcoal (`#161920`), muted steel borders (`#272b36`), crisp alabaster ink (`#f4f4f5`).
- **Zero Visual Clutter**: No ambient glow, no neon gradients, no backdrop blur stacks, no heavy shadows.

---

## 2. Semantic State Palette

Every color communicates a strict algorithmic meaning and is always paired with secondary visual structure (border width, badge text, dashed vs solid stroke, or pointer arrows):

| State Token | Meaning | Paired Cue |
| :--- | :--- | :--- |
| `--state-idle` | Default unexamined or inactive element | 1px hairline border |
| `--state-active` | Currently pointed-to / active frame / cursor | 2px cobalt border + pointer label |
| `--state-compare` | Elements currently under comparison | 2px amber border + comparison bracket |
| `--state-mutate` | Element being written, swapped, inserted, or deleted | 2px coral border + motion arc/badge |
| `--state-target` | Pivot, search target, root, or special sentinel | 2px violet border + pill badge |
| `--state-done` | Sorted, visited, matched, or verified invariant | Subtle sage fill + check/solid border |
| `--state-muted` | Eliminated search space / discarded branch | Reduced opacity + dashed outline |

---

## 3. Motion Choreography

- **Persistent Keyed Elements**: Stage cells, pointers, brackets, variable chips, and the code glider remain mounted across steps so all state shifts animate continuously instead of hard-cutting.
- **Micro-updates** (`180ms`): Focus shifts, narration fade, variable chip highlight.
- **Standard Glide / Step** (`420ms` inside `950ms` default step cadence): Pointer glides, range bracket contraction, code highlight glider, comparison focus elevation.
- **Structural Mutation** (`520ms`): Array swap arc/FLIP, node insertion/deletion, tree link reattachment.
- **Easing**: Decelerating cubic curves (`cubic-bezier(0.22, 1, 0.36, 1)`) for spatial clarity; physical ease (`cubic-bezier(0.34, 1.35, 0.64, 1)`) sparingly for settled swaps.
- **Reduced Motion**: When `prefers-reduced-motion: reduce` is matched or toggled in UI, transition durations drop to `0ms` while state transitions remain immediate and readable.
