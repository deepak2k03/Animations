---
name: accessibility
description: >-
  Enforces keyboard operability, WCAG contrast ratios, semantic HTML/ARIA controls, screen-reader live updates, and prefers-reduced-motion support. Use on all UI components, styles, and standalone HTML builds.
---

# Accessibility Skill

Use this skill across every stylesheet, component, and rendered animation to guarantee inclusive usability.

## Mandatory Accessibility Requirements

1. **Keyboard-Only Operability**:
   - Every control (input fields, presets, randomize, play/pause, step back/forward, timeline scrubber, theme toggle) MUST be reachable via `Tab` in logical DOM order and operable via `Enter`/`Space`/arrow keys (`?` opens the shortcuts dialog on demand without cluttering the header).
   - Maintain crisp `:focus-visible` outlines (`2px solid var(--focus-ring)` with `outline-offset: 2px`)—never write `outline: none` without a clear replacement.
2. **Color Contrast & Non-Color Cues**:
   - Text contrast ≥ `4.5:1` against its background in both light and dark themes (`3:1` for large text and active UI borders/SVG strokes).
   - Never rely solely on color to communicate state; combine with badges, border thickness, dashed vs solid strokes, or text indicators.
3. **Reduced Motion (`prefers-reduced-motion`)**:
   - Honor `@media (prefers-reduced-motion: reduce)` automatically in CSS (`tokens.css` & `components.css`) AND wire `createThemeManager()` so `TimelinePlayer` and `TweenRunner` snap visual transitions immediately without losing step progression or educational clarity—without adding a header Motion On/Off button.
4. **Semantic Markup & Screen Readers**:
   - Use native `<button>`, `<input>`, `<label for>`, `<select>`, and landmarks (`<header>`, `<main>`, `<aside>`, `<footer>`).
   - Use `aria-live="polite"` on the explanation step panel so screen readers announce step changes cleanly during manual stepping (avoid overwhelming screen readers during rapid auto-play).
   - Use `role="alert"` on input validation error banners.
   - Include descriptive `aria-label` on icon-only transport buttons and SVG stage containers (`role="img"` or interactive element labels).
5. **Readable Sizing**:
   - Minimum control hit targets ≥ `36×36px` on desktop/touch; responsive layouts must never trap content behind horizontal page scrollbars at `360px` viewport width.
