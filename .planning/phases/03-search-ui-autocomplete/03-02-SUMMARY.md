---
phase: 03-search-ui-autocomplete
plan: 02
subsystem: ui
tags: [react, datetime, toggle, radiogroup, aria]

requires:
  - phase: 01-typed-api-edge
    provides: ConnectionParams (date/time/isArrivalTime shape) informing value formats
provides:
  - nowDatetimeLocal(now?) pure formatter → local YYYY-MM-DDTHH:mm
  - DateTimePicker controlled native datetime-local input
  - LeaveArriveToggle segmented radiogroup mapping to isArrivalTime (0|1)
  - SwapButton circular icon control (aria-label "Swap start and destination")
affects: [03-03 SearchBar assembly]

tech-stack:
  added: []
  patterns:
    - "Controlled presentational components (value + onChange/onClick only; no internal form state)"
    - "Pure date formatter with injectable Date for deterministic tests"

key-files:
  created:
    - app/src/features/search/datetime.ts
    - app/src/features/search/datetime.test.ts
    - app/src/features/search/DateTimePicker.tsx
    - app/src/features/search/DateTimePicker.test.tsx
    - app/src/features/search/LeaveArriveToggle.tsx
    - app/src/features/search/LeaveArriveToggle.test.tsx
    - app/src/features/search/SwapButton.tsx
    - app/src/features/search/SwapButton.test.tsx
  modified: []

key-decisions:
  - "default-to-now is provided by the reducer seeding nowDatetimeLocal() in 03-03; the picker only reflects value"
  - "LeaveArriveToggle uses radiogroup/radio semantics with arrow-key navigation, not a checkbox/switch"

patterns-established:
  - "datetime-local inputs tested via fireEvent.change + getByLabelText (segmented inputs have no textbox role and user.type is unreliable)"

requirements-completed: [SEARCH-03, SEARCH-04, SEARCH-05]

coverage:
  - id: D1
    description: "nowDatetimeLocal formats a Date as zero-padded local YYYY-MM-DDTHH:mm, seconds dropped"
    requirement: "SEARCH-03"
    verification:
      - kind: unit
        ref: "app/src/features/search/datetime.test.ts#formats a Date as local YYYY-MM-DDTHH:mm, dropping seconds"
        status: pass
    human_judgment: false
  - id: D2
    description: "DateTimePicker is a controlled native datetime-local input reflecting value, emitting onChange, accessibly labelled"
    requirement: "SEARCH-03"
    verification:
      - kind: unit
        ref: "app/src/features/search/DateTimePicker.test.tsx#renders a native datetime-local input reflecting the value prop"
        status: pass
    human_judgment: false
  - id: D3
    description: "LeaveArriveToggle switches between Leave at (0) and Arrive by (1), mapping to isArrivalTime, as a radiogroup"
    requirement: "SEARCH-04"
    verification:
      - kind: unit
        ref: "app/src/features/search/LeaveArriveToggle.test.tsx#calls onChange(1) when Arrive by is clicked"
        status: pass
    human_judgment: false
  - id: D4
    description: "SwapButton is a single-action control with accessible label 'Swap start and destination' and aria-hidden glyph"
    requirement: "SEARCH-05"
    verification:
      - kind: unit
        ref: "app/src/features/search/SwapButton.test.tsx#calls onClick exactly once when clicked"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-07-07
status: complete
---

# Phase 03 · Plan 02: When + Direction + Swap Controls

**Three controlled search-bar controls — native DateTimePicker, Leave/Arrive segmented radiogroup, and a circular SwapButton — plus a pure nowDatetimeLocal formatter, with 17 passing tests.**

## Performance

- **Duration:** ~12 min
- **Started:** 2026-07-07T17:16
- **Completed:** 2026-07-07T17:18
- **Tasks:** 3
- **Files created:** 8

## Accomplishments
- `nowDatetimeLocal(now?)`: pure local `YYYY-MM-DDTHH:mm` formatter (zero-padded, seconds dropped, injectable Date).
- `DateTimePicker`: controlled native `<input type="datetime-local">` (D-08), accessibly labelled "When".
- `LeaveArriveToggle`: `role="radiogroup"` with two radios (`Leave at`/`Arrive by`), arrow-key nav, maps to `isArrivalTime` 0/1 (D-09).
- `SwapButton`: 44×44 circular icon button, `aria-label="Swap start and destination"`, aria-hidden ⇅ glyph, disabled guard (D-10).

## Task Commits

1. **Task 1: nowDatetimeLocal + DateTimePicker** - `314ad28` (feat)
2. **Task 2: LeaveArriveToggle** - `14cab61` (feat)
3. **Task 3: SwapButton** - `0ca8687` (feat)

## Files Created/Modified
- `app/src/features/search/datetime.ts` / `.test.ts` - formatter + 3 tests
- `app/src/features/search/DateTimePicker.tsx` / `.test.tsx` - controlled picker + 3 tests
- `app/src/features/search/LeaveArriveToggle.tsx` / `.test.tsx` - segmented radiogroup + 5 tests
- `app/src/features/search/SwapButton.tsx` / `.test.tsx` - circular control + 3 tests

## Decisions Made
None - followed plan as specified. Controls are purely presentational/controlled; state ownership stays with the 03-03 reducer.

## Deviations from Plan
None - plan executed as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All three controls + the `nowDatetimeLocal` seed are ready for 03-03 assembly.
- Exported contracts for the 03-03 consumer:
  - `nowDatetimeLocal(now?: Date): string`
  - `DateTimePicker` props: `{ value: string; onChange: (v: string) => void; inputId: string; label?: string }`
  - `LeaveArriveToggle` props: `{ value: 0 | 1; onChange: (v: 0 | 1) => void; label?: string }`
  - `SwapButton` props: `{ onClick: () => void; disabled?: boolean }`

---
*Phase: 03-search-ui-autocomplete*
*Completed: 2026-07-07*
