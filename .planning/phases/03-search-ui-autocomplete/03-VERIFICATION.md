---
phase: 03-search-ui-autocomplete
verified: 2026-07-07T17:22:53Z
status: human_needed
score: 11/11 must-haves verified
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Run `cd app; npm run dev`, open the printed localhost URL, and visually inspect the search bar."
    expected: "A persistent Swiss/SBB-style top bar: white surface, Swiss-red (#EB0000) SwissRoute wordmark + Search button, clean typography and generous whitespace; From/To fields with the ⇅ swap between them, a native date/time input, and a Leave at | Arrive by segmented toggle. The bar stays pinned (sticky) at the top when the debug results render below."
    why_human: "D-01 (persistent-while-browsing layout) and D-02 (Swiss/SBB visual direction) are aesthetic/UX qualities. Structure is code-verified (sticky top-0, #EB0000 accents, composed controls), but visual quality and the 'stays visible while browsing' feel cannot be programmatically confirmed — and full browsing arrives with Phase 4's results UI."
---

# Phase 3: Search UI + Autocomplete Verification Report

**Phase Goal:** Users can specify a journey — start, destination, when, and direction — through a validated, autocomplete-driven form that submits real searches.
**Verified:** 2026-07-07T17:22:53Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

The phase goal is functionally achieved and behaviorally proven. Every roadmap Success Criterion and every plan-declared truth is verified against the actual codebase, with a passing behavioral test exercising each state transition (debounce, id-on-select, swap, validation, submit). One residual item — the visual/UX quality of the persistent Swiss-style bar (D-01/D-02) — is routed to human verification, which sets the overall status to `human_needed` (not a gap).

### Observable Truths

| #   | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| 1   | (SC1) Typing a partial station name shows debounced (300ms/min-2-char) suggestions; selecting one stores the stable Station.id, not free text (D-04/D-06) | ✓ VERIFIED | `useStationAutocomplete.ts` debounces via useState+setTimeout(300), `enabled: debouncedQuery.trim().length>=2`; `StationInput.selectStation` emits full Station; `searchReducer` SET_FROM stores `payload.id`. Tests: `useStationAutocomplete.test.ts` (5, incl. debounce boundary), `StationInput.test.tsx` id-on-select (click + ArrowDown+Enter) |
| 2   | (SC2/D-10) Swap start & destination in a single action | ✓ VERIFIED | `SwapButton` → `dispatch({type:'SWAP'})`; reducer SWAP exchanges (fromId,fromName)↔(toId,toName) in one action. Tests: `searchReducer.test.ts` SWAP, `SearchBar.test.tsx` "swaps the resolved From/To stations in one click" |
| 3   | (SC3) Pick date/time defaulting to now + toggle Leave at / Arrive by (D-08/D-09) | ✓ VERIFIED | `nowDatetimeLocal()` seeds `initialSearchState.datetime`; `DateTimePicker` native `datetime-local` reflects value/emits onChange; `LeaveArriveToggle` radiogroup maps 0/1→isArrivalTime. Tests: datetime (3), DateTimePicker (3), LeaveArriveToggle (5), reducer default-to-now assertion |
| 4   | (SC4/D-11/D-14) Empty or identical start/dest blocked with inline message; valid submit triggers a real search | ✓ VERIFIED | `validateSearch` returns exact copy; `SearchBar.handleSubmit` blocks + shows inline error, else builds ConnectionParams and renders `DebugResults` calling real `connections()`. Tests: empty-To, identical-station, valid-submit-renders-DebugResults |
| 5   | (D-05) Dropdown renders Searching…/No stations found/error inline states | ✓ VERIFIED | `StationInput` STATUS_MESSAGE map + exact copy incl. "Couldn't load suggestions. Try again." and empty body line. Tests: empty-state + error-state copy |
| 6   | (D-07) Combobox keyboard-navigable (↓/↑/Enter/Escape) and ARIA-correct | ✓ VERIFIED | `role="combobox"`, `aria-expanded/controls/activedescendant`, `role="listbox"`/`option` + `aria-selected`; keydown handler for Arrow/Enter/Escape/Tab. Test: "exposes combobox ARIA and manages aria-activedescendant + Escape" |
| 7   | (D-12) Search button disabled until both From and To hold a selected id | ✓ VERIFIED | `submittable=canSubmit(state)`; button `aria-disabled` + `cursor-not-allowed opacity-50` styling gated on it. Intentional aria-disabled (not native) reconciliation — see Deviation Assessment. Test: "gates the Search button until both stations are selected (D-12)" |
| 8   | (D-14) Valid submit calls real connections() API and renders raw departure/arrival/duration rows via throwaway DebugResults | ✓ VERIFIED | `DebugResults` useQuery→`connections()`, renders `from.departure — to.arrival — duration`; marked THROWAWAY; only SearchBar imports it. Test: renders DebugResults on valid submit |
| 9   | (D-13) Form state (from/to id, datetime, mode, errors) managed with useReducer | ✓ VERIFIED | `SearchBar` uses `useReducer(searchReducer, undefined, ()=>initialSearchState())`; pure reducer + selectors. Tests: 13 reducer tests |
| 10  | (D-01) Persistent top search bar; inputs in a compact bar, results reserved below | ✓ VERIFIED (structure) | `SearchBar` renders `sticky top-0 z-20` bar; DebugResults area below. Visual "stays visible while browsing" feel → human verification |
| 11  | (D-02) Swiss/SBB visual direction — white surfaces, #EB0000 accent, strong type, whitespace | ✓ VERIFIED (structure) | White bar, `#EB0000` wordmark/Search button/active toggle/focus rings, slate palette per UI-SPEC. Aesthetic quality → human verification |

**Score:** 11/11 truths verified (0 present, behavior-unverified). Visual quality of truths 10–11 routed to human verification.

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `app/src/features/search/useStationAutocomplete.ts` | Debounced TanStack Query hook | ✓ VERIFIED | 61 lines, imported+used by StationInput |
| `app/src/features/search/StationInput.tsx` | Accessible combobox | ✓ VERIFIED | 204 lines, imported+used by SearchBar |
| `app/src/features/search/icons.tsx` | Inline SVG icons | ✓ VERIFIED | StationTypeIcon + SearchIcon, used |
| `app/src/features/search/datetime.ts` | nowDatetimeLocal | ✓ VERIFIED | Pure, seeds reducer + tested |
| `app/src/features/search/DateTimePicker.tsx` | Native datetime-local | ✓ VERIFIED | Used in SearchBar |
| `app/src/features/search/LeaveArriveToggle.tsx` | Segmented radiogroup | ✓ VERIFIED | Used in SearchBar |
| `app/src/features/search/SwapButton.tsx` | Circular swap control | ✓ VERIFIED | Used in SearchBar |
| `app/src/features/search/searchReducer.ts` | Reducer + validate + canSubmit | ✓ VERIFIED | Pure, used in SearchBar |
| `app/src/features/search/SearchBar.tsx` | Assembled top bar | ✓ VERIFIED | Mounted in App.tsx |
| `app/src/features/search/DebugResults.tsx` | Throwaway panel | ✓ VERIFIED | Isolated (only SearchBar imports), marked disposable |

### Key Link Verification

| From | To | Via | Status |
| ---- | -- | --- | ------ |
| StationInput | useStationAutocomplete → locations() | TanStack Query | ✓ WIRED |
| StationInput.onSelect | searchReducer SET_FROM/SET_TO | dispatch stores Station.id (D-06) | ✓ WIRED |
| SwapButton.onClick | searchReducer SWAP | dispatch exchanges id/name pairs | ✓ WIRED |
| SearchBar submit | connections() | datetime split on 'T' → ConnectionParams → DebugResults | ✓ WIRED |
| App.tsx | SearchBar | replaces placeholder card, renders `<SearchBar/>` | ✓ WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| StationInput | suggestions | useStationAutocomplete → `locations()` API | Yes (live API, MSW-tested) | ✓ FLOWING |
| DebugResults | data | `connections()` API on submitted params | Yes (live API, MSW-tested) | ✓ FLOWING |
| SearchBar | state.fromId/toId/datetime | useReducer, seeded by nowDatetimeLocal | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Full suite | `npx vitest run` | 15 files, 80 tests passed | ✓ PASS |
| Typecheck | `npx tsc --noEmit -p tsconfig.app.json` | exit 0 | ✓ PASS |
| Lint | `npx eslint .` | exit 0 | ✓ PASS |
| Production build | `npm run build` | built in 157ms, dist emitted | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| SEARCH-01 | 03-01 | Start autocomplete suggestions | ✓ SATISFIED | StationInput+hook, tests pass |
| SEARCH-02 | 03-01 | Destination autocomplete | ✓ SATISFIED | Same reusable combobox for To |
| SEARCH-03 | 03-02 (control) + 03-03 (wiring) | Swap in one action | ✓ SATISFIED | SwapButton + reducer SWAP, tested |
| SEARCH-04 | 03-02 | Pick date/time, defaults to now | ✓ SATISFIED | DateTimePicker + nowDatetimeLocal, tested |
| SEARCH-05 | 03-02 | Leave/Arrive toggle | ✓ SATISFIED | LeaveArriveToggle→isArrivalTime, tested |
| SEARCH-06 | 03-03 | Submit + validation | ✓ SATISFIED | SearchBar validation + real connections(), tested |

All 6 requirement IDs from PLAN frontmatter (`requirements:` fields across 03-01/02/03) are accounted for and map to Phase 3 in REQUIREMENTS.md. No orphaned requirements — REQUIREMENTS.md maps exactly SEARCH-01..06 to Phase 3, all claimed by plans.

### Anti-Patterns Found

None. No TBD/FIXME/XXX/HACK/"not implemented" markers in modified files. The only `return null` (DebugResults when params===null) and empty-object literals are legitimate. DebugResults is properly isolated and explicitly marked throwaway (D-14).

### Deviation Assessment: aria-disabled Search button

**Assessed as a SOUND reconciliation, not a gap.** D-12 requires the Search button "disabled until both fields hold a selected station id," while D-11 + Success Criterion 4 require that clicking Search with an empty/identical field surfaces the exact validation message. A natively `disabled` button cannot fire a click event, making the two decisions mutually exclusive. The implementation resolves this correctly:

- `aria-disabled={!submittable}` conveys the disabled state to assistive technology.
- Visual disabled affordance preserved (`opacity-50 cursor-not-allowed`, no hover).
- The button stays clickable so `handleSubmit` runs `validateSearch`, renders inline errors, and refuses to call `connections()` when invalid (`setSubmittedParams(null)`).
- Both empty-field and identical-station submits are reachable and show the exact UI-SPEC copy (verified by passing tests).

This honors both locked decisions in spirit and is the accessibility-correct pattern. No override entry required — the truth is genuinely VERIFIED.

### Human Verification Required

**1. Visual/UX confirmation of the persistent Swiss-style search bar (D-01/D-02)**

- **Test:** `cd app; npm run dev`, open the localhost URL, inspect the search bar and submit a search.
- **Expected:** Persistent white sticky top bar with Swiss-red (#EB0000) wordmark and Search button, From/To fields with ⇅ swap between, native date/time input, Leave at | Arrive by toggle; clean typography and generous whitespace; the bar stays pinned when debug results render below.
- **Why human:** Aesthetic quality and the persistent-while-browsing feel are not programmatically verifiable; structure is code-verified but visual polish requires human eyes.

### Gaps Summary

No functional gaps. All 4 roadmap Success Criteria, all 11 merged must-have truths, all 10 artifacts (3-level + data-flow verified), and all 5 key links pass. Full test suite (80/80), typecheck, lint, and production build all succeed. The single outstanding item is a visual/UX confirmation of the Swiss/SBB design direction (D-01/D-02), which routes the overall status to `human_needed` — a soft checkpoint, not a blocker.

---

_Verified: 2026-07-07T17:22:53Z_
_Verifier: the agent (gsd-verifier)_
