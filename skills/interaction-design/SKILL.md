---
name: interaction-design
description: >-
  Defines standards for custom user input, inline validation, presets, seeded randomization, transport playback controls, and keyboard shortcuts. Use when designing controls or using shared/input/ and shared/interaction/.
---

# Interaction Design Skill

Use this skill when designing user controls, custom input parsing, validation feedback, and playback interaction flows.

## Custom Input First

Animations must never be locked to a single hardcoded dataset whenever custom input makes sense:

1. **Use `shared/input/input-bar.js`, `shared/components/dropdown.js`, & `shared/input/validators.js`**:
   - Accept natural human input formats (`[10, 4, 7]`, `10, 4, 7`, or `10 4 7`; `A->B:4, B->C:2`).
   - Validate strictly via pure validator functions returning `{ ok, value, error }`.
   - Use `createDropdown()` from `shared/components/dropdown.js` (never raw native `<select>`) for Preset and Speed menus so menus are keyboard-accessible, theme-styled, and auto-flip upward when near the viewport bottom.
   - Keep the input bar tucked inside the left stage column beneath `.dsa-transport` so fields remain compact and the desktop layout stays zero-scroll.
2. **Never Break Active Visualization on Bad Input**:
   - When the user enters invalid data (non-numeric token, unsorted array for binary search if unsorted mode isn't offered, exceeding max size), display a clear inline `role="alert"` error message explaining *how* to fix it, while leaving the previously valid animation running cleanly.
3. **Curated Edge-Case Presets + Deterministic Randomize**:
   - Always include 3–6 meaningful presets covering classic cases and edge cases (e.g., *Standard*, *Already Sorted*, *Reverse Sorted*, *Duplicates*, *Single Element*, *Not Found*).
   - Randomize MUST use `shared/utilities/prng.js` cleanly with deterministic seed sampling. Do NOT expose developer debug inspector drawers or raw JSON panels in the UI.

## Transport Controls & Playback Ergonomics

Use `shared/interaction/controls.js` and `shared/interaction/keyboard.js`:

- **Required Controls**: Restart (`Home`), Step Back (`←`), Play/Pause (`Space`), Step Forward (`→`), Jump to End (`End`), Interactive Step Scrubber, Speed Selector (`0.25×`, `0.5×`, `1×`, `1.5×`, `2×`, `4×`).
- **Auto-Pause on Manual Intervention**: If the user clicks `Step Back`, `Step Forward`, drags the scrubber, or edits input while playing, pause playback cleanly so the learner retains full control.
- **Input Reset Behavior**: Applying valid new input resets `TimelinePlayer` cleanly to Step `0` (`init`), ready to play or step immediately without stale highlights from the prior dataset.
- **Shortcut Guard**: Keyboard shortcuts MUST ignore keystrokes when focus is inside `<input>`, `<textarea>`, `<select>`, or `[contenteditable]`.
