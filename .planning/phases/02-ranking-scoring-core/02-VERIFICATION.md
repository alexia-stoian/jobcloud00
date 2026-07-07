---
phase: 02-ranking-scoring-core
verified: 2026-07-07T17:40:00Z
status: passed
score: 9/9 must-haves verified
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: none
  previous_score: n/a
---

# Phase 2: Ranking / Scoring Core Verification Report

**Phase Goal:** Deliver the pure, React-free ranking engine that sorts connections by fewest distinct transport types with duration as the blend/tiebreaker, validated against captured fixtures.
**Verified:** 2026-07-07T17:40:00Z
**Status:** passed
**Re-verification:** No — initial verification

> **Mode note:** ROADMAP marks this phase `mode: mvp`, but the phase goal is an engine-delivery goal (not an "As a … I want … so that …" user story), and the phase is pure logic with **no UI**. Per the phase instructions, standard goal-backward verification was applied against the ROADMAP success criteria (SC1–SC4) plus CONTEXT decisions D-01..D-13. There are correctly **no human visual-verification items**.

## Goal Achievement

### Observable Truths

| #   | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| 1 | SC1 — connections returned fewest-distinct-mode first, duration breaks ties | ✓ VERIFIED | `rankConnections` picks `best` via `isBetter` (score → transfers → arrival); `all` sorted chronologically. Tests: `scoring.fixtures.test.ts` SC1 (all-rail best = shortest single-mode; blend-band 1-mode/64min beats 2-mode/57min) + `rank.test.ts` "best is the fewest-distinct-mode trip within the blend band". PASS. |
| 2 | SC2 — all-rail IC→IR→S/ICE journey counts as 1 type via data-driven table | ✓ VERIFIED | `CATEGORY_MODE_MAP` folds IC/ICE/EC/IR/RE/R/S/… → TRAIN (`modes.ts:23-57`); `countDistinctTypes`. Test: SC2 asserts every all-rail fixture connection === 1. PASS. |
| 3 | SC3 — walk + empty placeholder sections excluded from the count | ✓ VERIFIED | `classifySection` returns WALK on `section.walk` truthy OR null journey; `extractModes` skips WALK (`modes.ts:65-92`). Tests: mixed-mode w/ WALK counts 2 (TRAIN+BUS); empty `sections` → 0. PASS. |
| 4 | SC4 — degenerate 1-mode/5h does NOT outrank 2-mode/70min (guardrail) | ✓ VERIFIED | `connections-degenerate-guardrail.json`: A=1-mode/300min (score 310), B=2-mode/70min (score 90). Test asserts `best.score===90`, `best.distinctTypes===2`, slow trip score 310. PASS. |
| 5 | D-01 — score = (10 × distinctTypes) + durationMinutes, lower wins | ✓ VERIFIED | `scoreConnection` (`rank.ts:93-97`) = `10 * countDistinctTypes + durationTerm`. Tests: IC-only ~56min → 66; train+walk+bus ~121min → 141. PASS. |
| 6 | D-12 — `{ best, all }`: best = global lowest score; all = chronological with best flagged | ✓ VERIFIED | `rankConnections` returns `{ best, all }` (`rank.ts:155-175`); `best.isBest=true`; `all` sorted by departure ascending; empty → `{best:null,all:[]}`; single → best===all[0]. Tests confirm all cases incl. non-mutation of input. PASS. |
| 7 | D-13 — per-trip breakdown complete with real times/durations | ✓ VERIFIED | `buildBreakdown` (`rank.ts:100-113`) maps every section in order → tag, raw category, from/to names, real dep/arr timestamps, per-section durationMinutes. Test: preserves order, tags walk vs rail with real durations. PASS. |
| 8 | D-04 — score is internal only, never surfaced as user-facing | ✓ VERIFIED | `score` documented internal in `rank.ts` header; grep of all `.tsx` outside `scoring/` finds **zero** references to `score` — nothing renders it. No UI in phase scope. PASS. |
| 9 | Taxonomy D-05..D-09 — rail→TRAIN, cable folds→CABLE, WALK excluded, unknown→OTHER | ✓ VERIFIED | `ModeClass` = exactly 6 counted classes; `CATEGORY_MODE_MAP` folds rail→TRAIN, FUN/GB/PB/CC/FUB→CABLE; unknown category → OTHER via `?? 'OTHER'`. Test: `classifySection('ZZZ')==='OTHER'`, counts as 1. PASS. |

**Score:** 9/9 truths verified (0 present-but-behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `app/src/lib/scoring/modes.ts` | Taxonomy + classify/count | ✓ VERIFIED | 3155 B; types-only import from api; imported by rank.ts + tests. |
| `app/src/lib/scoring/modes.test.ts` | Unit tests | ✓ VERIFIED | 14 tests pass. |
| `app/src/lib/scoring/rank.ts` | Duration/score/breakdown/rank | ✓ VERIFIED | 6604 B; imports only `../time/duration`, `./modes`, api TYPES. |
| `app/src/lib/scoring/rank.test.ts` | Unit tests | ✓ VERIFIED | 14 tests pass. |
| `app/src/lib/scoring/scoring.fixtures.test.ts` | End-to-end SC1–SC4 | ✓ VERIFIED | 8 tests pass; parses real fixtures via `ConnectionsResponseSchema`. |
| `app/src/test/fixtures/connections-degenerate-guardrail.json` | SC4 fixture | ✓ VERIFIED | Schema-valid; A=300min, B=70min epoch spans. |

### Key Link Verification

| From | To | Via | Status |
| ---- | -- | --- | ------ |
| `rank.ts` | `time/duration.ts` | `computeDurationMinutes` (D-10), `parseDurationString` fallback (D-11) | ✓ WIRED — `computeConnectionDuration` uses first-dep→last-arr timestamps, falls back to duration string when NaN. |
| `rank.ts` | `modes.ts` | `classifySection`, `countDistinctTypes` | ✓ WIRED — consumed in `scoreConnection`/`buildBreakdown`. |
| `scoring.fixtures.test.ts` | fixtures | `ConnectionsResponseSchema.parse` → `rankConnections` | ✓ WIRED — real captured-fixture path end-to-end. |
| Tiebreak | `rank.ts` `isBetter` | equal score → fewer transfers → earlier arrival (D-03) | ✓ WIRED — test-confirmed. |

### Behavioral Spot-Checks / Toolchain (re-run by verifier)

| Check | Command | Result | Status |
| ----- | ------- | ------ | ------ |
| Full test suite | `cd app; npx vitest run` (default reporter) | 18 files, **116 passed** (36 scoring: 14+14+8) | ✓ PASS |
| Type check | `cd app; npx tsc --noEmit` | exit 0 | ✓ PASS |
| Lint | `cd app; npx eslint .` | exit 0 | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
| ----------- | ----------- | ------ | -------- |
| RANK-01 | 02-02, 02-03 | ✓ SATISFIED | Score formula, guardrail, duration derivation, `{best,all}`, breakdown, tiebreak. |
| RANK-02 | 02-01, 02-03 | ✓ SATISFIED | Data-driven taxonomy, WALK exclusion, unknown→OTHER. |

### Anti-Patterns Found

None. No TODO/FIXME/XXX/TBD/HACK/PLACEHOLDER markers in any phase-modified file. No stubs, empty implementations, or hardcoded empty data. Un-timable duration handled with a documented finite penalty (no NaN in ordering).

### Human Verification Required

None. Pure-logic phase with no UI — all criteria are programmatically verifiable and were verified via passing behavioral tests.

### Gaps Summary

No gaps. All four ROADMAP success criteria (SC1–SC4) and every relevant CONTEXT decision (D-01, D-04, D-05..D-13) are backed by substantive, wired implementation and passing behavioral tests. The full toolchain (116 tests, tsc, eslint) is green when re-run by the verifier.

---

_Verified: 2026-07-07T17:40:00Z_
_Verifier: the agent (gsd-verifier)_
