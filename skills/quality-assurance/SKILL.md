---
name: quality-assurance
description: >-
  Provides the pre-completion verification workflow for builds, unit tests, edge cases, standalone file:// integrity, responsiveness, accessibility, and visual polish. Use before finishing any change to shared/, tools/, or animations/.
---

# Quality Assurance Skill

Run this verification checklist before marking ANY animation or `shared/` infrastructure change complete.

## 1. Automated Verification Gate

Run from the workspace root:

```bash
npm run build:all
npm run check
```

Confirm:
- `tools/validate.mjs` exits `0` (all skills valid, all `shared/` modules load cleanly, all `animations/*/*/index.html` up-to-date with zero external HTTP dependencies or module script tags, `prefers-reduced-motion` present).
- `node --test` executes all `tests/*.test.js` and `animations/*/*/tests/*.test.js` with **0 failures** and **0 skipped tests**.

## 2. Algorithmic & Edge-Case Verification

Verify in `tests/algorithm.test.js` and interactively in the browser:
- Standard nominal case produces exact textbook result and operation count.
- Minimum valid / empty input, single element, duplicates, sorted, reverse sorted, boundary/negative values, and max valid size all complete without runtime errors or visual overlap.
- Invalid custom inputs trigger clear inline validation alerts without corrupting or clearing the current valid stage.

## 3. Standalone Browser Verification (`index.html`)

Verify the compiled `animations/<category>/<slug>/index.html`:
- Opens directly via `file://` with **zero console errors** and **zero failed network requests**.
- Transport controls (`Restart`, `Step Back`, `Play/Pause`, `Step Forward`, `End`, `Scrubber`, `Speed`) and keyboard shortcuts (`Space`, `ArrowRight`, `ArrowLeft`, `Home`, `End`, `?`) behave accurately—including jumping backward/forward rapidly mid-transition.
- Responsive behavior holds cleanly at desktop (`1440px`), laptop (`1024px`), tablet (`768px`), and mobile (`375px`) widths without clipped text or overlapping pointers.
- Light theme, dark theme, and OS `prefers-reduced-motion` support all work cleanly.
- Confirm **no developer inspector / debug drawer** (`dsa-debug-drawer`) is present anywhere in the UI.

## 4. Final Polish Pass

Before concluding, remove:
- Redundant labels, floating decorative pills, unused CSS rules, dead debug logs, developer debug drawers, or visual clutter.
- Verify spacing consistency, contrast, and crispness across all four synchronized educational views (Stage, Explanation, Code, Variables).
