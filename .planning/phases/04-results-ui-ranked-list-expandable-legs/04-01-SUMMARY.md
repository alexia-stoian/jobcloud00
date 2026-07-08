# 04-01 SUMMARY — ±12h window data layer + platform fields

**Status:** complete
**Requirements:** RESULT-05, RESULT-03, RESIL-02

## What was built

- **`app/src/lib/scoring/rank.ts`** — added `departurePlatform`/`arrivalPlatform` to `SectionBreakdown`; `buildBreakdown` populates both from `section.departure.platform ?? null` / `section.arrival.platform ?? null` (additive, non-breaking). Extended `rank.test.ts` with present-value + null-coercion cases.
- **`app/src/features/results/connectionKey.ts`** — stable dedup key `dep|arr|line` per D-02 with sentinel fallbacks.
- **`app/src/features/results/fetchConnectionWindow.ts`** — bidirectional datetime-cursor stitcher covering ±12h. Constants `WINDOW_HOURS=12`, `PAGE_LIMIT=16`, `MAX_CALLS_PER_DIRECTION=12`. Forward (`isArrivalTime=0`) + backward (`isArrivalTime=1`) loops with all four stop conditions (bound, empty page, no-new-after-dedup, call cap). Cursors converted via `Intl.DateTimeFormat` in `Europe/Zurich` (`formatZurichCursor`); Zurich wall-clock→epoch via `zurichWallClockToEpoch` (DST-safe offset from Intl).
- **`app/src/features/results/useConnectionWindow.ts`** — single `useQuery` keyed `['connections-window', from, to, date, time, isArrivalTime]`; disabled on null params; whole window cached as one entry (RESIL-02). Ranking deferred to 04-02.

## Tests

- `rank.test.ts` — 16 pass (incl. 2 new platform tests)
- `connectionKey.test.ts` — 4 pass
- `fetchConnectionWindow.test.ts` — 6 pass (Zurich formatting summer/winter/round-trip; dedup + both-direction coverage; no-new termination; call cap)
- `useConnectionWindow.test.tsx` — 3 pass (disabled-on-null; resolves window; identical re-submit served from cache)
- `tsc --noEmit` clean; `eslint` clean.

## Notes / resolved assumptions

- **A1 (Zurich cursor formatting):** verified — `en-CA` yields `YYYY-MM-DD`, `en-GB` + `hourCycle:'h23'` yields `HH:mm`; summer (CEST +02:00) and winter (CET +01:00) fixed-epoch tests confirm correctness.
- **A2 (backward-paging fixture):** covered by a synthetic param-driven MSW handler exercising both directions.
- JSX-in-test forced `useConnectionWindow.test.tsx` (`.tsx`, not `.ts`).

## Commits
- `868c58b` T1 platform fields
- (T2) connectionKey + window stitcher
- (T3) useConnectionWindow hook
