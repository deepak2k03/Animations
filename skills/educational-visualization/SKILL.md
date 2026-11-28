---
name: educational-visualization
description: >-
  Structures algorithmic pedagogy: What/Why/Next explanations, synchronized code execution, live variable watches, and visual cues without narration. Use when designing step granularity, labels, legends, or educational panels.
---

# Educational Visualization Skill

Use this skill to ensure every visualization teaches effectively **without external narration or video voiceover**.

## The Five Questions Every Step Answers

For every non-trivial step, a learner looking silently at the screen must immediately perceive:

1. **WHAT** is happening right now? (`Compare arr[2] (14) with target (16)`)
2. **WHERE** is it happening? (Spotlight highlights + pointer badges + comparison bracket on stage)
3. **WHY** is the algorithm doing this? (`14 < 16, so target cannot be in the left half [0..2]`)
4. **WHAT** changed? (Updated variable chips highlighted + element mutation animated)
5. **WHAT** happens next? (`Advance low = mid + 1 = 3 for the next iteration`)

## Synchronized Four-Channel Alignment

Keep all four educational channels strictly synchronized and **smoothly animated** on every `Step`:

1. **Stage Motion Graphics**: Persistent keyed cells/nodes, gliding pointers, contracting range brackets, focal comparison bridges, and proportional progress/halving meters.
2. **Explanation Card (`shared/educational/explanation-panel.js`)**: Concise 1–2 sentence *What* + *Why* + optional *Next* cue with subtle micro-fade transitions when step text updates. Never write essay paragraphs; keep each field scannable in < 2 seconds.
3. **Smooth Gliding, Multi-Language Code Execution (`shared/educational/code-panel.js`)**: Uses the floating `.dsa-code-glider` highlight bar (`transform: translate3d(...)` + `height`) with editorial syntax highlighting, smooth auto-scroll, and inline runtime annotations (`← 16 < 23`). Provide idiomatic **JavaScript, Python, C++, and Java** code tabs via the `languages` config (using `lineMap` whenever a language like Python has fewer lines than brace-delimited languages).
4. **Persistent Variable & Metric Watch (`shared/educational/variables-panel.js`)**: Preserves mounted variable chips across steps so changed values highlight smoothly without element flicker.

## Legend & Self-Explanation

- Always include a compact semantic `Legend` (`shared/components/legend.js`) showing only the states actually used in the current visualization.
- Label structural invariants directly on the stage when helpful (e.g., `"Sorted suffix"`, `"Active window [l..r]"`, `"Call Stack Frame #2"`).
- End every trace with an explicit **Completion Step** stating the final answer, key complexity/operation counts observed for this specific input, and verified post-condition.
