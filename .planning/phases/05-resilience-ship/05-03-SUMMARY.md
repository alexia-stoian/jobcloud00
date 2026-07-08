---
phase: 05-resilience-ship
plan: 03
subsystem: results
tags: [resilience, error-boundary, code-splitting, react-lazy, tanstack-query, tdd]
dependency_graph:
  requires:
    - deriveStatus (05-01 results state model, sibling — untouched here)
  provides:
    - ErrorBoundary (reusable class boundary for per-panel isolation)
    - Lazy TripMap chunk (Leaflet split out of the main bundle, D-09)
    - Per-panel ErrorBoundary wrapping in DetailPanel (D-07 isolation)
    - Weather panel error-with-retry + no-data hardening (D-06)
  affects:
    - app/src/features/results/DetailPanel.tsx
    - app/src/features/map/TripMapSection.tsx
    - app/src/features/weather/TripWeatherSection.tsx
tech_stack:
  added: []
  patterns:
    - "React 19 class ErrorBoundary (getDerivedStateFromError → fallback) — no react-error-boundary dep"
    - "React.lazy + Suspense to emit Leaflet as a separate on-demand Rollup chunk (D-09)"
    - "Each optional panel wrapped in its own boundary (never one app-wide) so throws stay local (D-07)"
    - "useQuery refetch surfaced as a 'Try again' affordance in the isError branch (D-06)"
    - "Deletable-feature pattern: boundary import + usage confined to the marked wire-in block"
key_files:
  created:
    - app/src/ui/ErrorBoundary.tsx
    - app/src/ui/ErrorBoundary.test.tsx
    - app/src/features/weather/TripWeatherSection.test.tsx
  modified:
    - app/src/features/map/TripMapSection.tsx
    - app/src/features/weather/TripWeatherSection.tsx
    - app/src/features/results/DetailPanel.tsx
    - app/src/features/results/DetailPanel.test.tsx
decisions:
  - "D-06: each panel keeps loading + error-with-retry + no-data branches; boundary is defense-in-depth"
  - "D-07: per-panel ErrorBoundary isolation — a render throw degrades to an inline notice, never blanks results"
  - "D-09: TripMap lazy-loaded so Leaflet + leaflet CSS live in a separate chunk fetched on map open"
  - "No-data branch is unreachable via the real hook (fetchTripWeather maps 1:1 over waypoints; query disabled when none) — tested via a hook stub"
metrics:
  duration: ~20m (resumed session)
  completed: 2026-07-08
  tasks: 3
  files: 7
status: complete
---

# Phase 5 Plan 03: Panel Isolation & Graceful Degradation Summary

Hardened the two optional on-demand detail panels (Trip Map, Trip Weather) so neither can ever
break the core results view: a ~25-line reusable class `ErrorBoundary` wraps each panel
individually, the Leaflet-heavy `TripMap` is code-split via `React.lazy`/`Suspense`, and the
weather panel now has a full loading / error-with-retry / no-data set of branches. The single
marked wire-in block in `DetailPanel` remains the only core touch-point (deletable pattern).

## What Was Built

- **`ui/ErrorBoundary.tsx`** (Task 1, prior commit `f6f88eb`) — a minimal React 19 class
  boundary: `static getDerivedStateFromError() → { hasError: true }`, rendering `fallback`
  instead of the crashing subtree. JSDoc documents the render/lifecycle-only isolation nuance
  (async/event/network errors stay in the panels' own `isError` branches).
- **`map/TripMapSection.tsx`** (Task 2) — replaced the static `import { TripMap }` with
  `const TripMap = lazy(() => import('./TripMap.tsx').then(m => ({ default: m.TripMap })))` and
  wrapped it in `<Suspense fallback={…animate-pulse skeleton…}>`, moving Leaflet + its CSS into
  a separate on-demand chunk while preserving the single deletable import site.
- **`weather/TripWeatherSection.tsx`** (Task 2) — added a Swiss-red "Try again" secondary button
  to the `isError` branch that calls `refetch()`; loading and `data.length === 0` no-data
  branches left intact. `useTripWeather`'s public shape unchanged beyond reading `refetch`.
- **`results/DetailPanel.tsx`** (Task 3) — inside the existing marked "Phase 6/7 wire-in" block,
  wrapped each of `TripMapSection` and `TripWeatherSection` in its own `ErrorBoundary` with a
  panel-local fallback ("Map/Weather isn't available right now."). The boundary import sits in
  the marked block so deleting the block removes it too. Header, duration/changes, ModeIconGroup,
  and LegList untouched.

## Tests

- **`ErrorBoundary.test.tsx`** — fallback on child render-throw; children when nothing throws.
- **`TripWeatherSection.test.tsx`** (new) — QueryClientProvider (`retry:false`) + MSW real
  network: (1) 500 → "Try again" appears; (2) error → swap to success handler → click retry →
  weather rows + temperatures render, retry gone; (3) no-data fallback via a stubbed hook.
- **`DetailPanel.test.tsx`** — kept the 3 existing tests; added (a) a structural test asserting
  both panels + header/Details render, and (b) a cross-sibling isolation test that forces a
  render throw inside a mocked `TripMapSection` and asserts the map fallback shows WHILE the
  weather "Show weather" button and the trip header/Details survive (proves SC4 / D-07).

## Verification

- `npx vitest run src/features/weather/TripWeatherSection.test.tsx` — 3 passed
- `npx vitest run src/features/results/DetailPanel.test.tsx` — 5 passed
- `npx tsc --noEmit` — clean (exactOptionalPropertyTypes / noUncheckedIndexedAccess honored)
- `npm run lint` — clean
- Full suite: **37 files, 202 tests passed**

## TDD Gate Compliance

Task 1 followed RED → GREEN in the prior session (commit `f6f88eb`). Tasks 2 and 3 were resumed
with implementation code already present; the missing/updated tests were authored and run to
green (they fail against the un-hardened code — e.g. no "Try again" button, no per-panel
fallback — confirming they exercise the new behavior).

## Deviations from Plan

**1. [Note] No-data branch tested via a hook stub rather than an MSW empty response.**
- **Found during:** Task 2 (writing `TripWeatherSection.test.tsx`).
- **Issue:** The plan asks to assert the no-data fallback "for an empty-but-ok response". The
  `data.length === 0` branch is unreachable through the real hook: `fetchTripWeather` maps 1:1
  over the trip's waypoints (so a successful response always yields `waypoints.length` rows), and
  `useTripWeather` disables the query when there are no waypoints. No MSW response can therefore
  produce an empty-but-successful `data`.
- **Fix:** Kept error/retry on the real hook + MSW (the higher-value proof — retry performs a real
  network refetch), and drove the no-data branch by stubbing `useTripWeather` to `{ data: [],
  isPending: false, isError: false }` for that single test. No production code changed.
- **Files modified:** `app/src/features/weather/TripWeatherSection.test.tsx`.
- **Commit:** `75c3989`.

No package installs (threat T-05-03-SC accept). No architectural changes.

## Notes

- Out of scope and untouched per plan: `ResultsRegion.tsx`, `deriveStatus`, `useConnections`
  (owned by 05-01/05-02). The separate-Leaflet-chunk `npm run build` assertion is verified in
  05-04 per the plan's manual/observed note.
- Boundaries catch render/lifecycle throws only; Open-Meteo async failures remain handled by the
  panel's `isError` + Retry (threat T-05-03-02) — the boundary is defense-in-depth.

## Commits

- `f6f88eb` feat(05-03): add shared class ErrorBoundary for panel isolation (Task 1, prior session)
- `75c3989` feat(05-03): lazy-load TripMap chunk + harden weather retry/no-data (Task 2)
- `7d615ae` feat(05-03): isolate each detail panel behind its own ErrorBoundary (Task 3)

## Self-Check: PASSED
