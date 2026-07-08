---
phase: 04-results-ui-ranked-list-expandable-legs
verified: 2026-07-08T09:40:00Z
status: passed
score: 5/5 must-haves verified
behavior_unverified: 0
overrides_applied: 0
mode: mvp
---

# Phase 4: Results UI (ranked list + expandable legs) Verification Report

**Phase Goal:** Users can see and trust the ranked connections — the simplest option first, clearly labelled, browsable across a ±12h window (SBB-style), with full per-leg detail in a master-detail panel on demand.
**Verified:** 2026-07-08T09:40:00Z
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Success Criteria (ROADMAP contract)

| # | Success Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | User sees a ranked list of connection options with the best (recommended) option first | ✓ PASS | `ResultsList.tsx` renders `all[]` as a `role="listbox"`; `useConnections` exposes the single global `best` from `rankConnections`. Best is auto-selected (`ResultsRegion` render-phase sync, D-08) and the list auto-scrolls the requested time to top (D-04). Per SC5, the list is deliberately chronological with the best highlighted/recommended in place (D-05), not physically reordered — the two criteria are reconciled by the roadmap itself. Tests: "renders ConnectionCards in chronological order", "best trip auto-selected". |
| 2 | Rank-1 option visually marked "Simplest" with a distinct-mode count | ✓ PASS | `ConnectionCard.tsx` L59-68: `trip.isBest` renders red `Simplest` badge + `formatModes(trip.distinctTypes)`. Test: "shows exactly one Simplest badge in the whole list, in place". |
| 3 | Each option summarizes dep/arr times, duration, changes, and transport modes with icons | ✓ PASS | `ConnectionCard.tsx` renders `formatClock` dep→arr, `formatDuration`, `formatChanges`, and `<ModeIconGroup>`. Internal score is NEVER rendered (D-06 confirmed by inspection + card test). |
| 4 | Clicking a connection opens master-detail (list left / detail right) revealing each leg (stops, times, line/mode, walking segments w/ durations, platform when present) | ✓ PASS | `ResultsRegion.tsx` md:grid master-detail + narrow full-screen Back→Results; `DetailPanel.tsx` → `LegList.tsx` renders transit legs (mode/line/stations/times/per-leg duration/`Gl. {platform}` chip) and dashed walk segments with real `durationMinutes`. Platform data flows from `buildBreakdown` (rank.ts L110-111). Tests in DetailPanel/LegList/ResultsRegion suites. |
| 5 | App fetches/displays ±12h window (SBB earlier/later browsing); one global best highlighted; all trips chronological | ✓ PASS | `fetchConnectionWindow.ts` bidirectional datetime-cursor stitcher (±12h), Map dedup via `connectionKey`, bounded by `MAX_CALLS_PER_DIRECTION`. `useConnections` ranks the whole window as ONE set. Tests: "stitches both directions and de-duplicates", "terminates via no-new-connections", "capped at MAX_CALLS_PER_DIRECTION". |

**Score:** 5/5 criteria verified (0 present-but-behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `results/ConnectionCard.tsx` | Summary card, Simplest badge, no score | ✓ VERIFIED | Substantive (72 lines), imported by ResultsList, no score rendered |
| `results/ModeIconGroup.tsx` | Distinct counted modes, walk excluded | ✓ VERIFIED | Uses `extractModes`, `+N` overflow, walk hint uncounted (D-09) |
| `search/icons.tsx` | Boat/Cable/Other/Walk glyphs + `ModeIcon` mapper | ✓ VERIFIED | Exhaustive `MODE_ICON` Record over `ModeClass`; `ModeIcon`/`WalkIcon` exported |
| `results/fetchConnectionWindow.ts` | ±12h bidirectional stitcher + dedup | ✓ VERIFIED | DST-safe Zurich cursor, forward/backward walk, Map dedup, bounded |
| `results/connectionKey.ts` | Stable dedup key | ✓ VERIFIED | dep|arr|line with sentinel fallbacks |
| `results/useConnectionWindow.ts` | TanStack Query cache wrapper | ✓ VERIFIED | Keyed on search params, `enabled: params!==null` |
| `results/useConnections.ts` | Memoized rankConnections | ✓ VERIFIED | `useMemo(rankConnections, [data])`, exposes best/all |
| `results/ResultsList.tsx` | Accessible listbox + auto-scroll | ✓ VERIFIED | `role="listbox"`, roving tabindex, DOM-only `useLayoutEffect` scroll |
| `results/LegList.tsx` | Per-leg detail + Gleis chip | ✓ VERIFIED | Transit/walk legs, PlatformChip |
| `results/DetailPanel.tsx` | Master detail view | ✓ VERIFIED | Header + LegList, no score |
| `results/ResultsRegion.tsx` | Master-detail, best auto-selected | ✓ VERIFIED | Responsive grid, render-phase best sync, loading/empty/error floors |
| `lib/scoring/rank.ts` | SectionBreakdown platform fields | ✓ VERIFIED | `departurePlatform`/`arrivalPlatform` added + populated in `buildBreakdown` |
| `search/DebugResults.tsx` | Deleted | ✓ VERIFIED | File absent; zero references in codebase |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| SearchBar | ResultsRegion | `<ResultsRegion params={submittedParams} />` (L145) | ✓ WIRED |
| ResultsRegion | useConnections | `useConnections(params)` | ✓ WIRED |
| useConnections | useConnectionWindow | `useConnectionWindow(params)` + `useMemo(rankConnections)` | ✓ WIRED |
| useConnectionWindow | fetchConnectionWindow | `queryFn` | ✓ WIRED |
| fetchConnectionWindow | connectionKey | Map dedup | ✓ WIRED |
| ResultsRegion | ResultsList + DetailPanel | props | ✓ WIRED |
| DetailPanel | LegList | `trip.breakdown[]` (w/ platform) | ✓ WIRED |
| ConnectionCard | ModeIconGroup → ModeIcon | `extractModes` | ✓ WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real Data | Status |
| --- | --- | --- | --- | --- |
| ResultsList/ConnectionCard | `all[]` RankedTrips | rankConnections(fetchConnectionWindow → live API) | ✓ Yes | ✓ FLOWING |
| DetailPanel/LegList | `trip.breakdown[]` | buildBreakdown(connection.sections) | ✓ Yes | ✓ FLOWING |

### Behavioral Spot-Checks / Probe Execution

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Full test suite | `npm test` | 29 files, 167 tests passed | ✓ PASS |
| Production build (tsc strict + vite) | `npm run build` | 170 modules, built clean | ✓ PASS |

Behavior-dependent invariants each covered by a passing named test: bidirectional stitching+dedup, no-loop termination, MAX_CALLS cap, cache reuse (zero extra calls), best auto-selection, chronological order, single Simplest badge, DOM-only auto-scroll.

### Requirements Coverage

| Requirement | Description | Status | Evidence |
| --- | --- | --- | --- |
| RESULT-01 | Ranked list, best first | ✓ SATISFIED | ResultsList + useConnections |
| RESULT-02 | Card summary (times/duration/changes/modes) | ✓ SATISFIED | ConnectionCard |
| RESULT-03 | Expand to per-leg detail | ✓ SATISFIED | DetailPanel + LegList + platform fields |
| RESULT-04 | Master-detail layout | ✓ SATISFIED | ResultsRegion |
| RESULT-05 | ±12h browsable window | ✓ SATISFIED | fetchConnectionWindow |
| RANK-03 | Rank-1 marked "Simplest" | ✓ SATISFIED | ConnectionCard badge |
| RESIL-02 | Rate-limit-respecting caching | ✓ SATISFIED (Phase 1 + reinforced) | useConnectionWindow TanStack cache |

### Anti-Patterns Found

None. No `TBD`/`FIXME`/`XXX` debt markers, no stub returns, no orphaned/hollow artifacts in the phase's modified files.

### Human Verification Required

None required. All success criteria have automated behavioral coverage. (Optional manual smoke: visual master-detail responsiveness and auto-scroll feel against a live search — cosmetic only, not blocking.)

### Gaps Summary

No gaps. All 5 ROADMAP success criteria and all plan-level must-have truths (4 plans) are verified against the codebase: artifacts exist, are substantive, are wired end-to-end (SearchBar → ResultsRegion → useConnections → useConnectionWindow → fetchConnectionWindow → API), and real data flows to both the ranked list and per-leg detail. DebugResults is deleted with no dangling references. Test suite (167/167) and strict build are green.

---

_Verified: 2026-07-08T09:40:00Z_
_Verifier: the agent (gsd-verifier)_
