---
phase: 03-search-ui-autocomplete
plan: 03
subsystem: ui
tags: [react, usereducer, validation, form, submit, tanstack-query]

requires:
  - phase: 03-search-ui-autocomplete
    provides: StationInput/useStationAutocomplete (03-01), DateTimePicker/LeaveArriveToggle/SwapButton/nowDatetimeLocal (03-02)
  - phase: 01-typed-api-edge
    provides: connections() API, ConnectionParams, Connection type
provides:
  - searchReducer + initialSearchState + validateSearch + canSubmit (useReducer form core)
  - SearchBar persistent top bar composing all controls with on-submit validation + disabled-until-valid Search
  - DebugResults throwaway panel (real connections() call) — DELETE in Phase 4
  - App shell now renders SearchBar
affects: [04-results-ui]

tech-stack:
  added: []
  patterns:
    - "useReducer form state with pure reducer + selector helpers (canSubmit/validateSearch)"
    - "aria-disabled Search button (not native disabled) so on-submit validation feedback stays reachable"

key-files:
  created:
    - app/src/features/search/searchReducer.ts
    - app/src/features/search/searchReducer.test.ts
    - app/src/features/search/SearchBar.tsx
    - app/src/features/search/SearchBar.test.tsx
    - app/src/features/search/DebugResults.tsx
  modified:
    - app/src/App.tsx

key-decisions:
  - "Search button uses aria-disabled + visual disabled styling rather than the native disabled attribute, so clicking with an incomplete/identical selection still surfaces the exact validation copy (reconciles D-11 with D-12)"
  - "SearchBar reconstructs a minimal Station ({id,name,coordinate:null,icon:null}) from reducer fromId/fromName to feed StationInput.selectedStation — the reducer stores only id+name"
  - "On valid submit, datetime is split on 'T' into date + time for ConnectionParams"

patterns-established:
  - "Selecting stations in RTL: type ≥2 chars, await findByRole('listbox'), then await within(listbox).findByText(name) to avoid the transient Searching… race"

requirements-completed: [SEARCH-06]

coverage:
  - id: D1
    description: "Form state (from id, to id, datetime, mode, errors) managed with useReducer; datetime defaults to now"
    requirement: "SEARCH-06"
    verification:
      - kind: unit
        ref: "app/src/features/search/searchReducer.test.ts#seeds datetime with nowDatetimeLocal(now) (default-to-now, D-08/SC3)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Submitting empty From/To or identical From/To is blocked with an inline message next to the offending field (D-11)"
    requirement: "SEARCH-06"
    verification:
      - kind: unit
        ref: "app/src/features/search/SearchBar.test.tsx#submitting with an empty To shows the error and does not search"
        status: pass
      - kind: unit
        ref: "app/src/features/search/SearchBar.test.tsx#submitting identical stations shows the different-stations error (D-11)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Search button is disabled until both From and To hold a selected station id (D-12)"
    requirement: "SEARCH-06"
    verification:
      - kind: unit
        ref: "app/src/features/search/SearchBar.test.tsx#gates the Search button until both stations are selected (D-12)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A valid submit calls the real connections() API and renders raw rows via the throwaway DebugResults panel (D-14)"
    requirement: "SEARCH-06"
    verification:
      - kind: unit
        ref: "app/src/features/search/SearchBar.test.tsx#renders DebugResults on a valid submit (SEARCH-06)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The ⇅ swap exchanges the stored From/To stations in one click end-to-end (SEARCH-03; control shell in 03-02, reducer SWAP wired here)"
    requirement: "SEARCH-06"
    verification:
      - kind: unit
        ref: "app/src/features/search/SearchBar.test.tsx#swaps the resolved From/To stations in one click (D-10)"
        status: pass
      - kind: unit
        ref: "app/src/features/search/searchReducer.test.ts#SWAP exchanges (fromId, fromName) with (toId, toName) in a single action (D-10)"
        status: pass
    human_judgment: false

duration: 18min
completed: 2026-07-07
status: complete
---

# Phase 03 · Plan 03: SearchBar Assembly + Reducer + Throwaway Debug Panel

**useReducer-backed persistent top search bar composing all Wave 1 controls with on-submit validation, an aria-disabled-until-valid Search button, and a throwaway DebugResults panel that proves the real connections() flow end-to-end.**

## Performance

- **Duration:** ~18 min
- **Started:** 2026-07-07T17:18
- **Completed:** 2026-07-07T17:22
- **Tasks:** 3
- **Files created:** 5, modified: 1

## Accomplishments
- `searchReducer` (+ `initialSearchState`, `validateSearch`, `canSubmit`): pure form core; datetime seeded to now (D-08), SET_FROM/SET_TO store id+name and clear that field's error, SWAP exchanges both pairs, SUBMIT_ATTEMPT computes the exact validation copy.
- `SearchBar`: persistent sticky top bar composing From/To `StationInput`s, ⇅ `SwapButton`, `DateTimePicker`, `LeaveArriveToggle`, and the Swiss-red Search button; on-submit validation (D-11, no nagging) + disabled-until-valid gating (D-12); forwards valid params to DebugResults.
- `DebugResults` (THROWAWAY, D-14): calls the real `connections()` API and renders raw departure/arrival/duration rows — marked disposable, deleted in Phase 4.
- `App.tsx` now renders `<SearchBar />` as the shell — the phase is a working interactive slice.

## Task Commits

1. **Task 1: searchReducer** - `59642ae` (feat)
2. **Task 2: SearchBar assembly** - `7f9cb9b` (feat)
3. **Task 3: DebugResults + App mount** - `25b4a8f` (feat)

## Files Created/Modified
- `app/src/features/search/searchReducer.ts` / `.test.ts` - form reducer + 13 tests
- `app/src/features/search/SearchBar.tsx` / `.test.tsx` - assembly + 7 tests
- `app/src/features/search/DebugResults.tsx` - throwaway verification panel
- `app/src/App.tsx` - mounts SearchBar (placeholder card removed)

## Decisions Made
- **aria-disabled instead of native `disabled` on Search.** The plan requires BOTH D-12 (disabled until both stations selected) AND the D-11 behavior "clicking Search with an empty To shows `Add a destination.`". A natively-disabled button cannot fire a click, so those two are mutually exclusive. Resolved with the accessible `aria-disabled` + visual disabled styling pattern; the submit handler runs `validateSearch` and refuses to search when errors exist. This preserves the disabled *affordance* (opacity, not-allowed cursor, aria-disabled) while keeping validation feedback reachable. Identical-station submits are reachable regardless because `canSubmit` only checks presence, not distinctness.

## Deviations from Plan

### Auto-fixed Issues

**1. [D-12 vs D-11 reconciliation] Search button uses aria-disabled, not native disabled**
- **Found during:** Task 2 (SearchBar assembly)
- **Issue:** Plan action says gate the button's `disabled` on `!canSubmit`, but behavior test 3 requires clicking Search with an empty To to surface `Add a destination.` — impossible with a natively-disabled button.
- **Fix:** Used `aria-disabled` + disabled styling; the submit handler validates and blocks the search. Empty/identical submits show the exact copy and never call connections().
- **Files modified:** app/src/features/search/SearchBar.tsx
- **Verification:** SearchBar.test.tsx "gates the Search button…", "submitting with an empty To…", and "submitting identical stations…" all pass.
- **Committed in:** 7f9cb9b (Task 2 commit)

---

**Total deviations:** 1 (D-11/D-12 reconciliation)
**Impact on plan:** Necessary for correctness — the two locked decisions could not both hold with a native disabled button. No scope change; both decisions honored in spirit.

## Issues Encountered
- RTL transient-loading race: `findByRole('listbox')` resolves during the "Searching…" state, so a synchronous `getByText(name)` failed. Fixed by using `await within(listbox).findByText(name)` in the selection helper.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- **Phase 4 (Results UI)** can now delete `DebugResults` and consume the submitted `ConnectionParams` to render the ranked list (feeding Phase 2's ranking engine).
- Exported for Phase 4: `SearchBar` (self-contained shell), and the reducer API (`searchReducer`, `initialSearchState`, `validateSearch`, `canSubmit`, `SearchState`, `SearchAction`).
- **Verify visually:** `cd app; npm run dev` and open the printed localhost URL — type a station in From/To, pick a time, and Search to see raw connections in the debug list.

---
*Phase: 03-search-ui-autocomplete*
*Completed: 2026-07-07*
