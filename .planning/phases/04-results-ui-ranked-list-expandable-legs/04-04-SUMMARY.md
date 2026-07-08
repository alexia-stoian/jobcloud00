# 04-04 SUMMARY — master-detail assembly + app wire-in

**Status:** complete
**Requirements:** RESULT-03, RESULT-04, RESULT-01, RESIL-02

## What was built

- **`app/src/features/results/LegList.tsx`** — vertical per-leg timeline rendering `RankedTrip.breakdown` directly (D-10). Transit legs: mode icon + line tag, from/to stations + times, per-leg duration, and a `Gl. {platform}` chip when platform present (omitted on null). Walk legs: dashed, muted `Walk {n} min` (`Walk` when duration unavailable), visually distinct.
- **`app/src/features/results/DetailPanel.tsx`** — labelled `region` (aria-label = trip time range): header (times, duration, changes, mode group, Simplest badge when best) + `Details` header + LegList. Score never rendered (D-06).
- **`app/src/features/results/ResultsRegion.tsx`** — master-detail: CSS two-column at `md:` (list left ~40% / detail right), single-column below. Narrow `viewMode` state opens full-screen detail with a `← Results` Back control (`aria-label="Back to results"`, restores focus). Best trip auto-selected on load via render-phase state sync (NOT setState-in-effect, D-08). Minimal floors: loading (`aria-live` polite), empty (`No connections found`), failure (`Couldn't load connections. Try again.`).
- **`app/src/features/search/SearchBar.tsx`** — now renders `<ResultsRegion params={submittedParams} />`; `DebugResults` import + usage removed.
- **`app/src/features/search/DebugResults.tsx`** — DELETED (Phase 3 D-14 throwaway).

## Tests

- `LegList.test.tsx` — 4 pass; `DetailPanel.test.tsx` — 4 pass; `ResultsRegion.test.tsx` — 6 pass (both columns render; best auto-selected + detail on first render; selection swaps detail; loading/empty/failure floors; null params → empty).
- `SearchBar.test.tsx` — 7 pass (updated to assert the `Connections` listbox instead of the deleted debug panel).
- **Full suite: 167 tests pass (29 files); `tsc --noEmit` clean; `eslint src` clean.**

## Commits
- (T1) LegList; (T2) DetailPanel; (T3) ResultsRegion + SearchBar wire-in + DebugResults deletion
