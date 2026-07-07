# Plan 02-03 Summary: End-to-End Fixture Tests

**Status:** Complete
**Requirements:** RANK-01, RANK-02
**Commit:** `test(scoring): end-to-end fixture tests mapping SC1-SC4 + guardrail fixture`

## What was built

- `app/src/test/fixtures/connections-degenerate-guardrail.json` — a hand-authored,
  schema-valid `ConnectionsResponse` with two connections: (A) a single-mode IC trip spanning
  exactly 300 min, and (B) a two-mode IR+B trip spanning exactly 70 min, with realistic
  epoch-SECOND timestamps so `computeConnectionDuration` derives 300 and 70. Backs SC4 (D-02),
  which the captured fixtures do not exercise.
- `app/src/lib/scoring/scoring.fixtures.test.ts` — 8 end-to-end tests feeding the real
  fixtures through `ConnectionsResponseSchema.parse` then `rankConnections`:
  - **SC1** — all-rail fixture: `all[]` chronological, `best` = shortest single-mode trip;
    PLUS the blend-winning direction (1-mode/64min score 74 beats 2-mode/57min score 77).
  - **SC2** — every all-rail connection has `countDistinctTypes === 1`.
  - **SC3** — the mixed-mode connection with a WALK leg counts 2 types (TRAIN+BUS); an empty
    sections array counts 0.
  - **SC4** — the degenerate fixture ranks the 2-mode/70min trip (score 90) as best over the
    1-mode/5h trip (score 310).
  - **Unknown category** — a `ZZZ` category classifies to OTHER and counts as one type.

## Verification

- `scoring.fixtures.test.ts` — 8 tests pass.
- Full app suite: **116 tests pass** (18 files); `tsc --noEmit` clean; `eslint .` clean.
- The degenerate fixture `safeParse`s against `ConnectionsResponseSchema`.

## Phase 2 outcome

All four ROADMAP success criteria (SC1–SC4) plus the unknown→OTHER behavior are proven by
explicit passing assertions against real + synthetic fixtures. The pure `lib/scoring/` engine
is ready for the Phase 4 results UI to consume `{ best, all }` + per-trip breakdown.
