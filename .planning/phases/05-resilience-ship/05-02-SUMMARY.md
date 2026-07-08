---
phase: 05-resilience-ship
plan: 02
subsystem: results
tags: [error-handling, resilience, tanstack-query, retry, a11y]
requires:
  - "05-01: deriveStatus + ResultsRegion state model (idle|loading|error|empty|ready)"
  - "api/client.ts: typed ApiError (kind/status)"
provides:
  - "connectionErrorCopy(error): friendly, leak-free error text"
  - "useConnections: { error, refetch, isFetching } passthrough"
  - "useConnectionWindow: quota-safe retry predicate"
  - "ResultsRegion error branch: friendly copy + working Retry button"
affects:
  - "app/src/features/results/*"
tech-stack:
  added: []
  patterns:
    - "Pure ApiError → copy mapper (no-leak)"
    - "TanStack Query retry predicate keyed on ApiError.kind/status"
    - "Per-query retry overrides client default retry (verified empirically)"
key-files:
  created:
    - app/src/features/results/connectionErrorCopy.ts
    - app/src/features/results/connectionErrorCopy.test.ts
  modified:
    - app/src/features/results/useConnectionWindow.ts
    - app/src/features/results/useConnections.ts
    - app/src/features/results/useConnections.test.tsx
    - app/src/features/results/ResultsRegion.tsx
    - app/src/features/results/ResultsRegion.test.tsx
decisions:
  - "D-04: single generic line covers 4xx/5xx/parse/unknown; only 429 + network get bespoke hints; never interpolate message/status/kind"
  - "D-05: retry predicate blocks all 4xx (incl. 429), caps network/5xx at one auto-retry"
  - "D-03: Retry button calls refetch(), disabled + aria-busy + 'Retrying…' while isFetching"
  - "Skipped optional ranking micro-copy (not a gate; would require restructuring)"
metrics:
  duration: ~13m
  completed: 2026-07-08
  tasks: 3
  files_created: 2
  files_modified: 5
  tests_added: 13
status: complete
---

# Phase 5 Plan 2: Error Handling + Quota-Safe Retry Summary

Turned the 05-01 error floor into real error handling: a pure `connectionErrorCopy(ApiError)`
mapper, a quota-safe TanStack retry policy, a widened `useConnections` passthrough
(`error`/`refetch`/`isFetching`), and a `ResultsRegion` error branch that shows friendly,
leak-free copy plus a working Retry button that recovers to results on success.

## What Was Built

- **`connectionErrorCopy.ts`** — pure `(error: unknown) => string`. 429 → "Too many requests…",
  network → "We couldn't reach the timetable service…", everything else (4xx/5xx/parse/non-Error)
  → a single generic line. Never interpolates `message`/`status`/`kind` (D-04 no-leak).
- **`useConnectionWindow.ts`** — added a `retry` predicate (D-05): 4xx incl. 429 never
  auto-retries; network/5xx retries at most once. A single ±12h window fans out to ~24 calls, so
  this hard-bounds worst-case at ~48 (not the default ~96) against the ~1000 req/day budget.
- **`useConnections.ts`** — widened `UseConnectionsResult` with `error: unknown`,
  `isFetching: boolean`, `refetch: () => void`, populated from the window query.
- **`ResultsRegion.tsx`** — error branch renders `connectionErrorCopy(error)` + a Swiss-red
  secondary Retry button (`onClick=refetch`, `disabled`/`aria-busy` while fetching,
  "Retrying…" label). idle/loading/empty/ready branches unchanged.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | Pure connectionErrorCopy mapper (TDD) | 33abb36 |
| 2 | Quota-safe retry + widen passthrough (TDD) | 5f0aaa1 |
| 3 | Error branch: friendly copy + Retry button | c386ad1 |

## Deviations from Plan

### [Rule 3 - Blocking] Test-client retry timing

- **Found during:** Task 2, then Task 3
- **Issue:** TanStack Query's **per-query** `retry` predicate (now set in `useConnectionWindow`)
  overrides the test client's `defaultOptions.queries.retry: false` — verified empirically. So a
  500 in tests auto-retried once with the default ~1000ms backoff, causing `waitFor`/`findBy`
  (1000ms default) to time out.
- **Fix:** Added `retryDelay: 0` to the test `QueryClient` defaults in both
  `useConnections.test.tsx` (`makeClient`) and `ResultsRegion.test.tsx` (`makeWrapper`) so any
  bounded auto-retry is instant and deterministic. `retryDelay` is not set by the hook, so the
  client default applies cleanly.
- **Files:** `useConnections.test.tsx`, `ResultsRegion.test.tsx`
- **Commits:** 5f0aaa1, c386ad1

### Optional item skipped (as permitted)

- Ranking micro-copy ("recommended = fewest changes") was left out — the plan marks it
  non-gating and "drop if it can't be done without restructuring". INSIGHT-01 remains deferred.

## Known Stubs

None.

## Threat Flags

None — no new network endpoints, auth paths, or trust-boundary surface introduced. All three
STRIDE mitigations from the plan's threat register are implemented and test-covered:
- T-05-02-01 (info disclosure): all copy routed through `connectionErrorCopy`; tests assert no
  digits leak in 429/500 copy.
- T-05-02-02 (self-DoS via retry): `retry` predicate blocks 4xx/429 and caps network/5xx at one.
- T-05-02-03 (re-click storm): Retry button `disabled` + `aria-busy` while `isFetching`.

## Verification

- `npx vitest run` — **215 passed** (38 files); +13 tests over the 202 baseline.
- `npx tsc --noEmit` — clean (exit 0).
- `npm run lint` — clean (exit 0).

## Self-Check: PASSED

- Files exist: connectionErrorCopy.ts, connectionErrorCopy.test.ts (created); useConnectionWindow.ts,
  useConnections.ts, useConnections.test.tsx, ResultsRegion.tsx, ResultsRegion.test.tsx (modified).
- Commits present: 33abb36, 5f0aaa1, c386ad1.
