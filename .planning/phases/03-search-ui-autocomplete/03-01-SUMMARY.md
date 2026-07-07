---
phase: 03-search-ui-autocomplete
plan: 01
subsystem: ui
tags: [react, autocomplete, combobox, tanstack-query, aria, msw]

requires:
  - phase: 01-typed-api-edge
    provides: locations() API, Station type, TanStack Query client, MSW test harness
provides:
  - useStationAutocomplete(query) debounced (300ms, min-2) hook over locations()
  - StationInput accessible WAI-ARIA combobox (id-on-select, inline states, keyboard nav)
  - StationTypeIcon + SearchIcon inline SVG components (zero new deps)
affects: [03-03 SearchBar assembly, 04-results-ui]

tech-stack:
  added: []
  patterns:
    - "Debounce via useState + setTimeout cleanup, feeding a gated TanStack useQuery (enabled on debounced length)"
    - "Hand-built combobox-with-listbox WAI-ARIA pattern (no Radix/Base UI)"
    - "Render-phase 'adjust state on prop change' to sync external selection into display text (no effect)"

key-files:
  created:
    - app/src/features/search/useStationAutocomplete.ts
    - app/src/features/search/useStationAutocomplete.test.ts
    - app/src/features/search/StationInput.tsx
    - app/src/features/search/StationInput.test.tsx
    - app/src/features/search/icons.tsx
  modified: []

key-decisions:
  - "Hook returns { suggestions, status } where status ∈ idle|min-chars|loading|empty|error|success"
  - "onSelect emits the whole Station so the parent stores the stable Station.id (D-06), never free text"
  - "aria-live region announces status copy; visible listbox rows carry the same copy (tests tolerate the duplicate)"

patterns-established:
  - "Feature components under app/src/features/search/ with colocated *.test.ts(x)"
  - "Component tests use real timers + user-event + findBy (debounce fits the 1000ms poll); hook tests use fake timers to assert the 300ms boundary, then switch to real timers for async resolution"

requirements-completed: [SEARCH-01, SEARCH-02]

coverage:
  - id: D1
    description: "Typing ≥2 chars triggers a debounced (300ms) locations() query and shows suggestions"
    requirement: "SEARCH-01"
    verification:
      - kind: unit
        ref: "app/src/features/search/useStationAutocomplete.test.ts#does not fire the request before 300ms and fires it after"
        status: pass
      - kind: unit
        ref: "app/src/features/search/StationInput.test.tsx#renders suggestion rows from the API after typing ≥2 chars"
        status: pass
    human_judgment: false
  - id: D2
    description: "Selecting a suggestion stores the stable Station.id, not the typed text"
    requirement: "SEARCH-02"
    verification:
      - kind: unit
        ref: "app/src/features/search/StationInput.test.tsx#clicking a suggestion emits the full Station with the stable id and collapses the list"
        status: pass
      - kind: unit
        ref: "app/src/features/search/StationInput.test.tsx#selecting with ArrowDown + Enter stores the stable id (D-06)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Dropdown renders Searching…/No stations found/error/min-chars inline states with exact UI-SPEC copy"
    requirement: "SEARCH-01"
    verification:
      - kind: unit
        ref: "app/src/features/search/StationInput.test.tsx#shows the loading/empty/error/min-chars state copy"
        status: pass
    human_judgment: false
  - id: D4
    description: "Combobox is keyboard-navigable (↓/↑/Enter/Escape) and ARIA-correct (role=combobox, aria-expanded/controls/activedescendant, listbox+options)"
    requirement: "SEARCH-01"
    verification:
      - kind: unit
        ref: "app/src/features/search/StationInput.test.tsx#exposes combobox ARIA and manages aria-activedescendant + Escape"
        status: pass
    human_judgment: false

duration: 20min
completed: 2026-07-07
status: complete
---

# Phase 03 · Plan 01: Autocomplete Engine + StationInput Combobox

**Debounced TanStack Query autocomplete hook + a hand-built accessible WAI-ARIA station combobox that emits the stable Station.id, backed by inline SVG icons and 14 passing tests.**

## Performance

- **Duration:** ~20 min
- **Started:** 2026-07-07T17:11
- **Completed:** 2026-07-07T17:16
- **Tasks:** 2
- **Files created:** 5

## Accomplishments
- `useStationAutocomplete(query)`: 300ms debounce + min-2-char gate over Phase 1 `locations()`; returns `{ suggestions, status }`. Never hits the API below 2 chars or before 300ms (quota-safe).
- `StationInput`: accessible combobox-with-listbox (role/aria-expanded/aria-controls/aria-activedescendant), keyboard map (↓/↑/Enter/Escape/Tab), inline loading/empty/error/min-chars states with exact copy, and `onSelect(Station | null)` storing the stable id (D-06). Editing/clearing a resolved field invalidates the stored id.
- `icons.tsx`: `StationTypeIcon` (train/tram/bus + pin fallback) and `SearchIcon`, all inline SVG — zero new dependencies.

## Task Commits

1. **Task 1: useStationAutocomplete hook** - `bff5cd2` (feat)
2. **Task 2: StationInput combobox + icons** - `0867f88` (feat)

## Files Created/Modified
- `app/src/features/search/useStationAutocomplete.ts` - debounced autocomplete hook
- `app/src/features/search/useStationAutocomplete.test.ts` - 5 hook tests (fake-timer debounce boundary + async states)
- `app/src/features/search/StationInput.tsx` - accessible combobox component
- `app/src/features/search/StationInput.test.tsx` - 9 component tests (RTL + MSW)
- `app/src/features/search/icons.tsx` - inline SVG icon set

## Decisions Made
- Used the render-phase "adjust state on prop change" pattern (tracking `prevSelectedId`) instead of a `useEffect` to reflect external selections (e.g. a future SWAP) into display text — the eslint `react-hooks/set-state-in-effect` rule forbids the effect approach.
- Component tests use real timers + `findBy*`/`findAllByText` (the 300ms debounce fits the 1000ms poll window) rather than fake timers, which are brittle with user-event + MSW async.

## Deviations from Plan
None - plan executed as written. Test filename kept as `useStationAutocomplete.test.ts` (per plan) despite JSX need — resolved by using `createElement` for the provider wrapper instead of renaming to `.tsx`.

## Issues Encountered
- `findByText` threw on duplicate matches because the `aria-live` region and visible listbox row share the same status copy — switched those assertions to `findAllByText(...).length > 0`.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- `StationInput` + `useStationAutocomplete` are ready for the From/To fields wired by 03-03.
- Exported contracts for the 03-03 consumer:
  - `useStationAutocomplete(query: string): { suggestions: Station[]; status: AutocompleteStatus }`
  - `StationInput` props: `{ label: string; selectedStation: Station | null; onSelect: (s: Station | null) => void; inputId: string; placeholder?: string }`
  - `StationTypeIcon({ icon?: string | null })`, `SearchIcon(props)`

---
*Phase: 03-search-ui-autocomplete*
*Completed: 2026-07-07*
