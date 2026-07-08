# 04-03 SUMMARY — presentational card layer

**Status:** complete
**Requirements:** RESULT-02, RANK-03

## What was built

- **`app/src/features/search/icons.tsx`** — added `BoatIcon`, `CableIcon`, `OtherIcon`, exported `WalkIcon`, and a `ModeIcon({ mode })` mapper backed by an exhaustive `Record<ModeClass, …>` (compile-checked, D-11). Existing exports untouched.
- **`app/src/features/results/resultsText.ts`** — shared copy helpers: `MODE_LABEL`, `formatChanges` (`0/1/N changes`), `formatModes` (`1 mode`/`2 modes`), `formatClock` (Zurich `HH:MM`).
- **`app/src/features/results/ModeIconGroup.tsx`** — distinct counted modes in first-seen order via `extractModes`; walk excluded from count but shown as a muted display-only hint (D-09); overflow past 4 collapses to `+N`; icons `aria-hidden`, human summary on the group `aria-label`.
- **`app/src/features/results/ConnectionCard.tsx`** — `role="option"` card: times, `formatDuration`, changes, ModeIconGroup, in-place "Simplest" badge + mode count only when `isBest` (D-05). Score NEVER rendered (D-06). Selection co-signalled with red left border + slate-50 fill + `aria-selected`.

## Tests

- `icons.test.tsx` — 8 pass (ModeIcon per ModeClass + WalkIcon + prop forwarding)
- `ModeIconGroup.test.tsx` — 3 pass (first-seen order; walk not counted; overflow +N)
- `ConnectionCard.test.tsx` — 5 pass (times/duration/changes; badge only when best; score absent from DOM; aria-selected; onSelect on click)
- `tsc --noEmit` clean; `eslint` clean.

## Commits
- (T1) icons + ModeIcon mapper
- (T2) ModeIconGroup + resultsText
- (T3) ConnectionCard
