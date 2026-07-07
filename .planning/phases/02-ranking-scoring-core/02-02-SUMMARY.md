# Plan 02-02 Summary: Ranking Engine

**Status:** Complete
**Requirement:** RANK-01
**Commit:** `feat(scoring): add ranking engine (rank.ts) for RANK-01`

## What was built

`app/src/lib/scoring/rank.ts` — the pure scoring core:

- `SectionBreakdown` / `RankedTrip` / `RankResult` interfaces (D-12/D-13).
- `computeConnectionDuration(connection)` — whole-journey span from first-section departure →
  last-section arrival via epoch timestamps (D-10); falls back to `parseDurationString` only
  when a timestamp is null (D-11).
- `scoreConnection(connection)` — `(10 × distinctTypes) + durationMinutes`, LOWER wins (D-01).
- `buildBreakdown(connection)` — ordered, classified per-section detail with real
  times/durations, self-contained for the Phase 4 detail panel (D-13).
- `rankConnections(connections)` — returns `{ best, all }`: `best` = single global lowest
  score (tiebreak: fewer transfers → earlier arrival, D-03); `all` = every trip in
  chronological order by departure with best flagged in place (D-12). Does not mutate input.

## Deviation / discretion note

- **Un-timable trips:** when duration is unavailable, a large finite penalty
  (`UNTIMABLE_DURATION_PENALTY = 100_000`) is substituted for the duration term so ordering
  stays total (no NaN in comparisons). Documented in the file head. Honors the plan's
  "sorts last, no NaN" acceptance criterion.

## Verification

- `rank.test.ts` — 14 unit tests pass, including the SC4 guardrail (1-mode/300min score 310
  loses to 2-mode/70min score 90), tiebreak order, chronological `all[]`, no-mutation.
- Purity: imports only `../time/duration`, `./modes`, and TYPES from `../../api/types`.

## For downstream (Phase 4 + 02-03)

`rankConnections` returns the `{ best, all }` contract with per-trip `breakdown` that powers
the results list, the highlighted-best trip, and the master-detail panel.
