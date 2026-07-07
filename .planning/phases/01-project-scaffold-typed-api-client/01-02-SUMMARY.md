---
phase: 01-project-scaffold-typed-api-client
plan: 02
subsystem: api
tags: [zod, fetch, tanstack-query, typescript, msw, transport-api]

requires:
  - phase: 01-01
    provides: "MSW/Vitest harness, QueryClient, app/ scaffold"
provides:
  - "Typed network edge over transport.opendata.ch (only place fetch/URLs/DTOs live)"
  - "ApiError (network|http|parse) + buildUrl + generic request<T> wrapper"
  - "Zod DTO schemas + z.infer types for consumed fields"
  - "locations(query) => Station[] and connections(params) => Connection[]"
affects: [01-03-time-core-fixtures, phase-02-search-ui, ranking-phase]

tech-stack:
  added:
    - "zod@4.4.3"
  patterns:
    - "api/ is the single network seam — no fetch outside client.ts"
    - "Every response validated via schema.safeParse; failures become typed ApiError"
    - "All GET params percent-encoded; no custom headers (no CORS preflight)"

key-files:
  created:
    - "app/src/api/types.ts (Zod schemas + inferred types)"
    - "app/src/api/client.ts (ApiError, buildUrl, request)"
    - "app/src/api/locations.ts (locations())"
    - "app/src/api/connections.ts (ConnectionParams, connections())"
    - "app/src/api/client.test.ts / locations.test.ts / connections.test.ts"
  modified:
    - "app/package.json / package-lock.json (zod)"

key-decisions:
  - "Modeled only consumed fields; products kept as string[] (mode derivation deferred to modes.ts in a later phase)"
  - "ApiError carries a discriminating kind + optional status/cause; parse failures wrap the ZodError as cause"
  - "buildUrl drops undefined AND empty-string params to avoid garbage queries"

patterns-established:
  - "Pattern: typed API client with raw-DTO isolation (ARCHITECTURE Pattern 2)"
  - "Pattern: defensive nullable/optional schemas per PITFALLS.md"

requirements-completed: [RESIL-02]

coverage:
  - id: D1
    description: "Zod DTO schemas + inferred types for consumed transport.opendata.ch fields"
    verification:
      - kind: automated
        ref: "cd app; npx tsc -b (exit 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "ApiError + request wrapper map network/http/parse failures to typed errors; params encoded; no custom GET headers"
    requirement: "RESIL-02"
    verification:
      - kind: unit
        ref: "app/src/api/client.test.ts (7 tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Typed locations() and connections() delegate to request() and return validated DTOs; isArrivalTime forwarded"
    verification:
      - kind: unit
        ref: "app/src/api/locations.test.ts + connections.test.ts (4 tests)"
        status: pass
    human_judgment: false

duration: 14 min
completed: 2026-07-07
status: complete
---

# Phase 01 Plan 02: Typed API Client Summary

**Zod-validated, error-safe network edge over transport.opendata.ch — ApiError + request wrapper plus typed locations()/connections().**

## Performance

- **Duration:** ~14 min
- **Completed:** 2026-07-07
- **Tasks:** 3
- **Files created:** 7

## Accomplishments
- Hand-wrote Zod DTO schemas (Station/Checkpoint/Journey/Section/Connection + envelopes) covering only consumed fields, defensively nullable/optional per PITFALLS.md, exporting `z.infer` types.
- Built `ApiError` (kind `network|http|parse`, optional status/cause) and a generic `request<T>` wrapper that GETs with no custom headers, percent-encodes params, and maps every failure path to a typed error via `schema.safeParse` (D-07/D-08).
- Implemented `locations(query)` and `connections(params)` — the only `fetch` callers — returning validated `Station[]` / `Connection[]`, forwarding `isArrivalTime`.
- 11 new tests (client 7, locations 2, connections 2); full suite is 13 passing.

## Task Commits

1. **Task 1: Zod DTO schemas** - `939f8d7` (feat)
2. **Task 2: ApiError + request wrapper (TDD)** - `d182e71` (test) → `0f2c596` (feat)
3. **Task 3: locations() + connections()** - `c6130a1` (feat)

## Files Created/Modified
- `app/src/api/types.ts` - Zod schemas + inferred DTO types
- `app/src/api/client.ts` - ApiError, buildUrl, request<T>
- `app/src/api/locations.ts` - locations(query) => Station[]
- `app/src/api/connections.ts` - ConnectionParams + connections() => Connection[]
- `app/src/api/*.test.ts` - unit tests for all of the above
- `app/package.json` / `package-lock.json` - added zod@4.4.3

## Decisions Made
- Kept `products` as `string[]` only — mode detection is unreliable from it (PITFALLS) and belongs in a later `modes.ts`.
- `request` wraps a `ZodError` as `ApiError.cause` on parse failure for debuggability without leaking Zod types to callers.

## Deviations from Plan
None - plan executed as written. (The plan's `--reporter=basic` verify flag is unavailable on Vitest 4; ran with the default reporter, same as plan 01-01.)

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Typed `connections()`/`locations()` and the `Connection` DTO are ready for plan 01-03 (time core + real fixtures) and later ranking/search phases.
- No blockers.

---
*Phase: 01-project-scaffold-typed-api-client*
*Completed: 2026-07-07*
