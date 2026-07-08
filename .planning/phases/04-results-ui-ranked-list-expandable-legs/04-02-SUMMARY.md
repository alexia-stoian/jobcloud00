# 04-02 SUMMARY — rank layer + ranked ResultsList

**Status:** complete
**Requirements:** RESULT-01, RESULT-05, RANK-03

## What was built

- **`app/src/features/results/useConnections.ts`** — composes `useConnectionWindow` with `useMemo(() => rankConnections(data ?? []))` keyed on the fetched window (D-03). Returns `{ best, all, isPending, isError }`; ranks the whole de-duplicated window as one set (single global best, chronological `all`).
- **`app/src/features/results/ResultsList.tsx`** — `role="listbox"` (`aria-label="Connections"`, `aria-activedescendant`) rendering one `ConnectionCard` per trip in chronological order (not reordered — best badge stays in place, D-05). Roving tabindex + ArrowUp/Down/Home/End keyboard nav. DOM-only `useLayoutEffect` auto-scroll: writes container `scrollTop` to the first trip departing at/after the requested epoch (D-04), keyed on a `scrollKey` so selection changes don't re-trigger it. No `scrollIntoView`, no setState-in-effect.
- **`connectionCardId`** moved into `resultsText.ts` (non-component module) so both the list and 04-04's region share the stable id helper without a fast-refresh warning.

## Tests

- `useConnections.test.tsx` — 2 pass (ranked `{best, all}`, chronological, exactly one best; pending/error passthrough)
- `ResultsList.test.tsx` — 4 pass (chronological order; exactly one in-place Simplest badge; keyboard nav Arrow/Home/End; auto-scroll layout effect writes scrollTop on new result set)
- `tsc --noEmit` clean; `eslint` clean (0 warnings — no react-hooks/set-state-in-effect).

## Commits
- (T1) useConnections rank layer
- (T2) ResultsList + auto-scroll
