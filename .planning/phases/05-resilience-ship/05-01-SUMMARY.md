---
phase: 05-resilience-ship
plan: 01
subsystem: results
tags: [resilience, ui-state, skeleton, tanstack-query, tdd]
dependency_graph:
  requires: []
  provides:
    - deriveStatus (pure status discriminant seam for 05-02 retry wiring)
    - ResultsListSkeleton (animate-pulse loading placeholder)
    - ResultsRegion single-discriminant render model
  affects:
    - app/src/features/results/ResultsRegion.tsx
tech_stack:
  added: []
  patterns:
    - "Single status discriminant (idle|loading|error|empty|ready) driving one rendered branch (D-01)"
    - "idle evaluated before pending to guard enabled:false skeleton flash (Pitfall 1)"
    - "Tailwind v4 animate-pulse skeleton (no new dependency)"
key_files:
  created:
    - app/src/features/results/deriveStatus.ts
    - app/src/features/results/deriveStatus.test.ts
    - app/src/features/results/ResultsListSkeleton.tsx
    - app/src/features/results/ResultsListSkeleton.test.tsx
  modified:
    - app/src/features/results/ResultsRegion.tsx
    - app/src/features/results/ResultsRegion.test.tsx
decisions:
  - "D-01: exactly one of five mutually-exclusive states via a single discriminant"
  - "D-02: loading state is an animate-pulse skeleton, not a bare text line"
  - "Kept existing error floor text unchanged; 05-02 replaces it with copy + Retry"
metrics:
  duration: ~10m
  completed: 2026-07-08
  tasks: 3
  files: 6
status: complete
---

# Phase 5 Plan 01: Resilient Results State Model Summary

Replaced the stacked Phase-4 loading/error/empty floors in `ResultsRegion` with a
provably-exhaustive single `status` discriminant (`idle | loading | error | empty | ready`),
an `animate-pulse` skeleton for the in-flight state, and a no-connections empty block that
stays textually distinct from the error floor — the first MVP slice of RESIL-01.

## What Was Built

- **`deriveStatus.ts`** — a pure `deriveStatus(params, isPending, isError, count): ResultsStatus`
  implementing D-01. `idle` is evaluated first (guards the `enabled:false ⇒ isPending true`
  case so no skeleton flashes before a search — RESEARCH Pitfall 1), then `error` beats
  `loading`, then a resolved zero-count response maps to `empty` (covers 200-with-null
  resolution — Pitfall 3), else `ready`.
- **`ResultsListSkeleton.tsx`** — an `aria-busy` region with an `sr-only`
  "Loading connections…" label (preserving the existing a11y contract) and four
  `animate-pulse` placeholder cards on a white Swiss/SBB surface. No new dependency.
- **`ResultsRegion.tsx`** — refactored to derive `status` once (after the unchanged
  render-phase auto-select / `requestedEpoch` logic) and render exactly one branch off it.
  The loading branch now renders `<ResultsListSkeleton />` instead of the bare text line;
  error and empty blocks are unchanged. JSDoc updated to describe the new state model.

## Verification

- `npx vitest run src/features/results/deriveStatus.test.ts` — 5 passed
- `npx vitest run src/features/results/ResultsListSkeleton.test.tsx` — 2 passed
- `npx vitest run src/features/results/ResultsRegion.test.tsx` — 6 passed
- `npx tsc --noEmit` — clean (exactOptionalPropertyTypes / noUncheckedIndexedAccess honored)
- `npm run lint` — clean
- Full suite: **35 files, 195 tests passed**

## TDD Gate Compliance

Tasks 1 and 2 followed RED → GREEN: a failing test was written first (module absent),
then the implementation made it pass. Task 3 updated the existing behavioral test to
assert the skeleton (sr-only label + `animate-pulse`) before/with the refactor.

## Deviations from Plan

None — plan executed exactly as written. No package installs (threat T-05-01-SC accept).

## Notes

- The MSW "unhandled request" line observed during the `ResultsRegion` loading test is a
  pre-existing background ±12h window-edge fetch fired after the synchronous assertion; the
  test suite passes and this behavior is unchanged by this plan (not caused by these edits).
- Out of scope and untouched per plan: `ResultsRegion` retry affordance (05-02), and
  ui/map/weather/DetailPanel (05-03).

## Self-Check: PASSED
