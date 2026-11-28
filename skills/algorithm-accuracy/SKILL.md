---
name: algorithm-accuracy
description: >-
  Verifies faithful algorithmic semantics, operation order, pointer invariants, boundary conditions, and edge-case behavior. Use whenever writing or reviewing src/algorithm.js or algorithm tests.
---

# Algorithm Accuracy Skill

Use this skill before writing `src/algorithm.js` and again while writing `tests/algorithm.test.js` to guarantee 100% algorithmic fidelity.

## Non-Negotiable Correctness Rules

1. **Exact Operation Order**:
   - Every comparison, assignment, swap, recursive call, return, or relaxation shown on screen must correspond strictly to what the real algorithm executes, in the exact same order.
   - Never combine distinct algorithmic operations into one misleading visual shortcut (e.g., never silently pre-sort or hide intermediate pointer updates like `mid = low + Math.floor((high - low) / 2)` before comparing `arr[mid]`).
2. **Code-to-Trace Consistency**:
   - Every line in `CODE_LINES` must accurately describe the trace steps mapped to it.
   - If the code checks `arr[j] > arr[j + 1]`, variables and highlights on that step must show `j` and `j + 1` being compared before any swap step happens.
3. **Invariant Integrity**:
   - Loop bounds (`<=` vs `<`), off-by-one boundaries (`high = n - 1` vs `high = n`), 0-based vs 1-based indexing (e.g., binary heap parent/child math), and termination criteria must match textbook correctness exactly.
   - Mutation steps must show the new mutated state cleanly AFTER the comparison/decision step that triggered them.

## Mandatory Edge-Case Matrix

Every `src/algorithm.js` + `tests/algorithm.test.js` MUST explicitly handle and verify all applicable edge cases:

- **Empty input** (`[]`, empty graph, or clean validation rejection if algorithm requires ≥ 1 element)
- **Single element** (`[42]`)
- **Two elements** (sorted `[1, 2]` and unsorted `[2, 1]`)
- **All duplicate values** (`[5, 5, 5, 5]`) and mixed duplicates
- **Already sorted** & **Reverse sorted** inputs
- **Boundary values**: negative integers, zero, large integers (`Number.MAX_SAFE_INTEGER` bounds or domain cap)
- **Missing vs Present Targets** (at index `0`, middle, last index, smaller than min, larger than max)
- **Disconnected / cyclic / single-node graphs** (for graph algorithms)
- **Maximum allowed input size** (completes cleanly below `TraceBuilder`'s `maxSteps` cap)

## Pure Testing Verification

- Assert final outputs AND intermediate step invariants (e.g., monotonicity of sorted suffix in insertion/selection/bubble sort, shrinking `[low..high]` interval in binary search, accurate operation counters).
- Assert determinism: calling `generateTrace(input)` twice yields deep-equal traces.
