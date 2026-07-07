---
phase: 01-project-scaffold-typed-api-client
plan: 03
subsystem: testing
tags: [duration, time, dst, msw, fixtures, zod, transport-api]

requires:
  - phase: 01-01
    provides: "MSW/Vitest harness (server), app/ scaffold"
  - phase: 01-02
    provides: "Zod response schemas (LocationsResponseSchema/ConnectionsResponseSchema)"
provides:
  - "Pure epoch-based duration/time core (computeDurationMinutes, parseApiDateTime, formatDuration, parseDurationString)"
  - "Three real captured API fixtures with provenance (locations + all-rail + mixed train/bus)"
  - "fixtures.test.ts validating each fixture against the 01-02 Zod schemas"
  - "Reusable opt-in MSW handlers serving the fixtures for offline testing"
affects: [phase-02-scoring-ranking, phase-ui, all-later-test-suites]

tech-stack:
  added: []
  patterns:
    - "Pure primitive-based domain core in lib/ — no imports from api/ or react"
    - "Duration from numeric epoch timestamps (tz/DST-independent), NaN sentinel over throwing"
    - "Real captured fixtures + schema-validation as a cross-plan data contract"
    - "Opt-in MSW handlers (server.use) rather than global registration"

key-files:
  created:
    - "app/src/lib/time/duration.ts + duration.test.ts"
    - "app/src/test/fixtures/locations-zuer.json"
    - "app/src/test/fixtures/connections-all-rail.json"
    - "app/src/test/fixtures/connections-mixed-mode.json"
    - "app/src/test/fixtures/README.md"
    - "app/src/test/fixtures/fixtures.test.ts"
    - "app/src/test/msw/handlers.ts + handlers.test.ts"
  modified:
    - "app/tsconfig.app.json (resolveJsonModule)"

key-decisions:
  - "Kept the time core dependency-free (no date-fns-tz): epoch subtraction is inherently tz/DST-safe, and parseApiDateTime relies on the embedded offset"
  - "computeDurationMinutes returns a documented NaN sentinel (DURATION_UNAVAILABLE) rather than throwing"
  - "Mixed-mode fixture route Zürich HB -> Lenzerheide, Post reliably yields IC (train) + B (PostBus)"

patterns-established:
  - "Pattern: duration is computed from epoch timestamps for ranking; the duration string is display-fallback only"
  - "Pattern: fixtures are schema-validated in-repo so a bad capture fails in Phase 1, not Phase 2"

requirements-completed: [RESIL-02]

coverage:
  - id: D1
    description: "Pure duration/time core computes from epoch timestamps (no NaN for valid trips), handles colon-less offset + DST"
    verification:
      - kind: unit
        ref: "app/src/lib/time/duration.test.ts (13 tests, incl. DST + overnight + null sentinel)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Three real captured API fixtures validate against the 01-02 Zod schemas"
    requirement: "RESIL-02"
    verification:
      - kind: unit
        ref: "app/src/test/fixtures/fixtures.test.ts (3 tests, safeParse)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Reusable MSW handlers serve the fixtures offline for both endpoints"
    verification:
      - kind: unit
        ref: "app/src/test/msw/handlers.test.ts (3 tests)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Fixtures confirmed as real live captures satisfying D-10 (blocking human-check)"
    verification:
      - kind: manual_procedural
        ref: "checkpoint Task 4 — user approved 2026-07-07"
        status: pass
    human_judgment: true
    rationale: "D-10 requires human confirmation that captures reflect the real live API shape (field names/nullability)."

duration: 20 min
completed: 2026-07-07
status: complete
---

# Phase 01 Plan 03: Time Core + Real Fixtures Summary

**Pure epoch-based duration/time core plus three real captured transport.opendata.ch fixtures (schema-validated) and reusable offline MSW handlers.**

## Performance

- **Duration:** ~20 min
- **Completed:** 2026-07-07
- **Tasks:** 4 (3 auto + 1 blocking human-check)
- **Files created:** 9

## Accomplishments
- Built a pure, React-free, api-free `lib/time/duration.ts`: `computeDurationMinutes` (epoch-based, tz/DST-independent, NaN sentinel), `parseApiDateTime` (normalizes colon-less `+0200` offset), `formatDuration`, and `parseDurationString` (display fallback only) — 13 tests incl. DST-boundary and overnight cases (D-09).
- Captured three **real** live API fixtures (locations `Zür`, all-rail Zürich HB→Bern, mixed train+bus Zürich HB→Lenzerheide,Post) with provenance in `README.md`, each safeParse-validated against the 01-02 Zod schemas (D-10).
- Added reusable opt-in MSW handlers serving those fixtures for both endpoints (RESIL-02 offline testing).
- Human-check checkpoint approved: fixtures confirmed as real captures, closing the STATE.md field-name/nullability blocker.

## Task Commits

1. **Task 1: Pure duration/time core (TDD)** - `27b88a5` (test) → `22a27ca` (feat)
2. **Task 2: Real API fixtures + schema validation** - `eee115c` (feat)
3. **Task 3: Reusable MSW handlers** - `38a36b7` (feat)
4. **Task 4: Blocking human-check** - approved (no code change)

## Files Created/Modified
- `app/src/lib/time/duration.ts` / `duration.test.ts` - epoch duration core
- `app/src/test/fixtures/*.json` - three real captures
- `app/src/test/fixtures/README.md` - capture provenance
- `app/src/test/fixtures/fixtures.test.ts` - schema-validation of fixtures
- `app/src/test/msw/handlers.ts` / `handlers.test.ts` - offline handlers
- `app/tsconfig.app.json` - `resolveJsonModule` for fixture imports

## Decisions Made
- No `date-fns-tz` dependency — epoch-second math is inherently DST-safe and `parseApiDateTime` leans on the embedded offset, keeping the core pure.
- Chose Zürich HB → Lenzerheide, Post for the mixed fixture after probing several routes; it reliably includes an `IC` rail leg and a `B` PostBus leg.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Plan drift] Enabled resolveJsonModule**
- **Found during:** Task 2
- **Issue:** Importing fixture JSON into `fixtures.test.ts` requires `resolveJsonModule`, not in the base tsconfig.
- **Fix:** Added `resolveJsonModule: true` to `tsconfig.app.json`.
- **Verification:** `tsc -b` passes; fixtures import and validate.
- **Committed in:** eee115c (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 plan drift)
**Impact on plan:** Necessary for fixture imports. No scope creep.

## Issues Encountered
- Plan's `--reporter=basic` verify flag is unavailable on Vitest 4; used the default reporter (consistent with 01-01/01-02).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Duration core, real fixtures, and MSW handlers are ready for Phase 2 scoring/ranking and later UI phases.
- No blockers; the Phase 1 STATE.md field-name/nullability concern is resolved by real captures.

---
*Phase: 01-project-scaffold-typed-api-client*
*Completed: 2026-07-07*
