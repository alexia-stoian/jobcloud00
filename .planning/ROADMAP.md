# Roadmap: SwissRoute — Multimodal Route Finder

## Overview

SwissRoute is a static, client-only React + TypeScript + Vite SPA that calls
`transport.opendata.ch` directly and re-ranks Swiss transit journeys to minimize the
number of distinct transport types, using travel duration as the blend and tiebreaker.
The build follows the architectural seam and dependency chain: a typed, rate-limit-aware
API edge and time core come first, then the pure (React-free) ranking core that is the
product's differentiator and highest risk, then the search input surface, then the ranked
results UI, and finally explicit resilience states plus a static deploy. Each phase after
the foundation delivers a user-visible slice, while the API client and scoring core
necessarily underpin the UI that follows.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Project Scaffold + Typed API Client** - Vite/React/TS scaffold, rate-limit-aware typed API edge, and duration/time core (completed 2026-07-07)
- [x] **Phase 2: Ranking / Scoring Core** - Pure, test-first fewest-distinct-modes ranking with duration guardrail *(planned; built after Phase 3 — see build order note)*
- [x] **Phase 3: Search UI + Autocomplete** - Station autocomplete, swap, date/time, Leave/Arrive toggle, validation *(built next — depends only on Phase 1)*
- [x] **Phase 4: Results UI (ranked list + expandable legs)** - Ranked cards with "Simplest" badge, mode icons, and per-leg detail *(depends on Phase 3 + Phase 2)*
- [ ] **Phase 5: Resilience + Ship** - Loading/empty/error states, graceful API failure handling (incl. secondary Trip Map + Trip Weather panels), static deploy
- [x] **Phase 6: Trip Map** - "Show on map" button under the trip details opens a Leaflet map with the trip drawn as a red polyline, auto-fit zoom (short trips zoom in) *(trial kept — merged to main 2026-07-08)*
- [ ] **Phase 7: Trip Weather (OPTIONAL / trial)** - "Show weather" button beside the map button lists current weather (emoji + temp) for each mode-change departure city + destination via Open-Meteo *(isolated on branch `feature/trip-weather`; delete the branch to remove entirely)*

> **Build order note (2026-07-07):** Phase 3 (search UI) is built before Phase 2 (ranking core) to get an interactive, checkable UI sooner. Phase 3 depends only on the Phase 1 API client; Phase 2 is pure, self-contained logic that is slotted in before Phase 4 (results UI), which consumes both. Phase *numbers* are unchanged — only the execution order and dependencies were adjusted.

## Phase Details

### Phase 1: Project Scaffold + Typed API Client

**Goal**: Establish a working, typed, rate-limit-aware network seam over transport.opendata.ch (locations + connections) plus a correct duration/time core, so all later phases build on trustworthy data.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: RESIL-02
**Success Criteria** (what must be TRUE):

  1. A location lookup with a partial name (e.g. "Zür") returns typed station suggestions from the live API, with all params URL-encoded.
  2. A connections lookup returns typed journey DTOs whose durations are computed from epoch timestamps (no NaN from the `"00d01:55:00"` string).
  3. Repeated identical requests are served from cache rather than re-hitting the API, keeping usage under the daily quota.
  4. Malformed or failed responses surface as a typed `ApiError` instead of crashing.

**Plans**: 3 plans

Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Scaffold app/ (Vite + React 19 + TS strict + Tailwind v4), configure TanStack Query provider + MSW/Vitest harness, prove caching foundation (RESIL-02)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-02-PLAN.md — Typed API edge: ApiError + encoded request wrapper, hand-written Zod DTO schemas, locations() + connections()

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-03-PLAN.md — Pure lib/time/ duration core (epoch timestamps, Europe/Zurich, colon-less offset) + real captured API fixtures served via MSW

### Phase 2: Ranking / Scoring Core

**Goal**: Deliver the pure, React-free ranking engine that sorts connections by fewest distinct transport types with duration as the blend/tiebreaker, validated against captured fixtures.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: RANK-01, RANK-02
**Success Criteria** (what must be TRUE):

  1. Given captured API fixtures, connections are returned sorted with the fewest-distinct-mode journey first and duration breaking ties.
  2. An all-rail IC→IR→S journey is counted as 1 transport type, not 3, via a data-driven category→mode table.
  3. Walking and empty placeholder sections are excluded from the distinct-mode count.
  4. A degenerate 1-mode/5-hour option does not outrank a 2-mode/70-min option (the duration guardrail holds).

**Plans**: 3 plans

Plans:

**Wave 1**

- [x] 02-01-PLAN.md — `lib/scoring/modes.ts`: data-driven category→mode table + `classifySection`/`countDistinctTypes`/`extractModes` (walk & empty excluded; WALK tagged) (RANK-02)

**Wave 2** *(blocked on Wave 1)*

- [x] 02-02-PLAN.md — `lib/scoring/rank.ts`: connection-duration derivation + `(10×distinctTypes)+durationMinutes` score with guardrail + `rankConnections` → `{ best, all }` with per-trip breakdown + tiebreak (RANK-01)

**Wave 3** *(blocked on Wave 2)*

- [x] 02-03-PLAN.md — End-to-end fixture tests mapping SC1–SC4 + unknown→OTHER, plus a degenerate slow-1-mode-vs-fast-2-mode guardrail fixture (RANK-01, RANK-02)

### Phase 3: Search UI + Autocomplete

**Goal**: Users can specify a journey — start, destination, when, and direction — through a validated, autocomplete-driven form that submits real searches.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: SEARCH-01, SEARCH-02, SEARCH-03, SEARCH-04, SEARCH-05, SEARCH-06
**Success Criteria** (what must be TRUE):

  1. User types a partial station name into start or destination and sees debounced autocomplete suggestions; selecting one stores the stable station id (not free text).
  2. User can swap start and destination with a single action.
  3. User can pick a date and time (defaulting to now) and toggle between "Leave at" and "Arrive by".
  4. Submitting with empty or identical start/destination is blocked with a validation message; a valid submit triggers a search.

**Plans**: 3 plans
**UI hint**: yes

Plans:

**Wave 1**

- [x] 03-01-PLAN.md — `useStationAutocomplete` (TanStack Query debounce 300ms/min-2-chars) + accessible `StationInput` combobox with inline states + id-on-select (SEARCH-01, SEARCH-02)
- [x] 03-02-PLAN.md — `DateTimePicker` (native, defaults to now) + `LeaveArriveToggle` segmented radiogroup + circular `SwapButton` (SEARCH-03, SEARCH-04, SEARCH-05)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-03-PLAN.md — `searchReducer` (useReducer) + `SearchBar` assembly with on-submit validation + disabled-until-valid Search + throwaway `DebugResults` panel + App mount (SEARCH-06)

### Phase 4: Results UI (ranked list + expandable legs)

**Goal**: Users can see and trust the ranked connections — the simplest option first, clearly labelled, browsable across a ±12h window (SBB-style), with full per-leg detail in a master-detail panel on demand.
**Mode:** mvp
**Depends on**: Phase 3, Phase 2
**Requirements**: RESULT-01, RESULT-02, RESULT-03, RESULT-04, RESULT-05, RANK-03
**Success Criteria** (what must be TRUE):

  1. User sees a ranked list of connection options with the best (recommended) option first.
  2. The rank-1 option is visually marked as the "Simplest" choice with a distinct-mode count.
  3. Each option summarizes departure/arrival times, total duration, number of changes, and the transport modes involved with mode icons.
  4. Clicking a connection opens a master-detail panel (list left, detail right) revealing each leg (stops, times, line/mode per leg, and walking segments with durations, platform when present).
  5. App fetches and displays trips spanning a ±12h window around the requested time (SBB-style earlier/later browsing); one global best trip (best score across the whole window) is highlighted, while all trips are listed chronologically.

**Plans**: 4 plans
**UI hint**: yes

Plans:

**Wave 1**

- [x] 04-01-PLAN.md — `useConnectionWindow` ±12h bidirectional datetime-cursor fetch hook (fetchConnectionWindow stitcher + connectionKey dedup + TanStack Query caching/cap) + additive SectionBreakdown platform fields (RESULT-05, RESULT-03, RESIL-02)
- [x] 04-03-PLAN.md — ConnectionCard (summary, "Simplest" badge, no score) + ModeIconGroup + icons.tsx extension (Boat/Cable/Other/Walk + ModeIcon mapper) (RESULT-02, RANK-03)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04-02-PLAN.md — `useConnections` (memoized rankConnections over the window) + ResultsList (chronological accessible listbox, best badged in place, auto-scroll requested-time-to-top) (RESULT-01, RESULT-05, RANK-03)

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 04-04-PLAN.md — LegList per-leg detail (transit/walk legs, Gleis chip) + DetailPanel + ResultsRegion master-detail (responsive, best auto-selected, minimal loading/empty/failure); wire into SearchBar and delete DebugResults (RESULT-03, RESULT-04, RESULT-01, RESIL-02)

### Phase 5: Resilience + Ship

**Goal**: The app degrades gracefully across every non-happy path and is deployed as static assets at a public URL.
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: RESIL-01
**Success Criteria** (what must be TRUE):

  1. User sees a distinct loading/skeleton state while a search runs.
  2. Empty / no-connections-found state is shown distinctly from an error state (empty ≠ error, including 200-with-null resolution).
  3. Network, 4xx/5xx, and 429/quota errors show a friendly message with a retry affordance.
  4. Secondary on-demand panels (Trip Map tiles, Trip Weather / Open-Meteo) degrade gracefully — each has a loading state, an error state with retry, and a no-data fallback, and a failure in either never breaks the results view.
  5. The app builds to static output and loads at a public deployed URL, with the added external origins (OpenStreetMap tiles, Open-Meteo API) working in production.

**Plans**: 4 plans
**UI hint**: yes

Plans:

**Wave 1** *(parallel — no file overlap)*

- [x] 05-01-PLAN.md — Loading/skeleton (animate-pulse) + single `status` discriminant with distinct empty (incl. 200-with-null) vs error states (RESIL-01)
- [x] 05-03-PLAN.md — Secondary-panel resilience: shared class ErrorBoundary, per-panel isolation in DetailPanel, React.lazy TripMap, weather retry/no-data fallback (RESIL-01)

**Wave 2** *(blocked on 05-01)*

- [x] 05-02-PLAN.md — Error handling: widen query layer (error/refetch/isFetching) + quota-safe retry policy + pure connectionErrorCopy(ApiError) + real Retry button; optional ranking micro-copy (RESIL-01)

**Wave 3** *(blocked on 05-02 + 05-03)*

- [~] 05-04-PLAN.md — Static build (code-split Leaflet ✓, bundle documented ✓) + Netlify SPA-fallback config ✓ + **live public deploy DEFERRED (awaiting user green light)** (RESIL-01)

### Phase 6: Trip Map (OPTIONAL / trial — isolated on `feature/trip-map`)

**Goal**: When a trip is selected, the user can press a button beneath the trip details to reveal a map of Switzerland with the trip drawn as a red line, auto-zoomed to the route.
**Depends on**: Phase 4
**Deletability**: Entire feature lives on git branch `feature/trip-map` and in the isolated `app/src/features/map/` folder. The only edit to existing code is a single clearly-marked `<TripMapSection>` mount in `DetailPanel.tsx`. To remove: delete the branch (nothing on `main` changes), or on the branch delete `features/map/` + the two marked lines in DetailPanel and run `npm uninstall leaflet react-leaflet @types/leaflet`.
**Success Criteria** (what must be TRUE):

  1. A "Show on map" button appears below the trip details in the detail panel; pressing it toggles a map.
  2. The selected trip is drawn as a red polyline through its stops (station coordinates from the API).
  3. The map auto-fits the route — short trips are zoomed in, not the whole country.
  4. Removing the feature (deleting the branch) leaves the rest of the app byte-for-byte intact.

**Stack**: Leaflet + react-leaflet, free OpenStreetMap tiles (no API key), client-only.

Plans:

- [x] 06-01: `tripGeometry.ts` pure polyline extractor (from/passList/to coords, dedup, validation) + tests
- [x] 06-02: `TripMap.tsx` (Leaflet map, red polyline, start/end markers, auto-fit zoom) + `TripMapSection.tsx` toggle
- [x] 06-03: Single wire-in in `DetailPanel.tsx` (marked for easy removal)

### Phase 7: Trip Weather (OPTIONAL / trial — isolated on `feature/trip-weather`)

**Goal**: Beside the map button, a "Show weather" button lists the current weather for the main parts of the trip — the departure city of each transport mode the traveller boards (each mode change), plus the destination.
**Depends on**: Phase 4 (+ sits beside Phase 6's button)
**Deletability**: Entire feature lives on git branch `feature/trip-weather` and in the isolated `app/src/features/weather/` folder. The only edit to existing code is a single clearly-marked `<TripWeatherSection>` mount (+ its import) in `DetailPanel.tsx`. To remove: delete the branch (nothing else changes), or delete `features/weather/` + the two marked lines in DetailPanel.
**Success Criteria** (what must be TRUE):

  1. A "Show weather" button appears next to the "Show on map" button below the trip details.
  2. Pressing it fetches (on demand) and lists current weather — emoji + condition + temperature — for the departure city of each boarded mode plus the destination.
  3. Loading and error states are shown distinctly; trips without coordinates degrade gracefully.
  4. Removing the feature (deleting the branch) leaves the rest of the app intact.

**Stack**: Open-Meteo current-weather API (free, no key), one batched request for all waypoints; TanStack Query caching; client-only.

Plans:

- [x] 07-01: `tripWaypoints.ts` pure waypoint extractor (departure of each boarded mode + destination, dedup, validation) + `weatherCode.ts` WMO→emoji/label mapper + tests
- [x] 07-02: `fetchWeather.ts` batched Open-Meteo fetch + `useTripWeather.ts` on-demand TanStack Query hook + tests
- [x] 07-03: `TripWeatherSection.tsx` toggle/panel + single wire-in in `DetailPanel.tsx` (marked for easy removal)

### Phase 8: Trip Realtime — live delays + platform changes (OPTIONAL / deletable — isolated on `feature/trip-realtime`)

**Goal**: Each leg of a selected trip surfaces real-time info the API already returns — a red "+N′" delay badge on delayed departures/arrivals, and a highlighted platform when present.
**Depends on**: Phase 4
**Deletability**: Feature lives in `app/src/features/realtime/` (pure `delayInfo` helper + `DelayBadge` component). The only core touch-point is a single clearly-marked block in `LegList.tsx` (an optional `connection` prop + marked badge render). Delete the folder + the marked lines to remove; nothing else changes.
**Success Criteria**:

  1. A leg whose departure/arrival has a positive `delay` shows a red "+N′" badge next to that time.
  2. A leg with no delay (delay null/0) shows no badge (graceful, common case).
  3. Platform/Gleis info remains shown; a changed platform is visually emphasized when the API signals it.
  4. Feature is fully removable via the deletable pattern; the core results view is unaffected if removed.

### Phase 9: Trip Occupancy — crowding indicator (OPTIONAL / deletable — isolated on `feature/trip-occupancy`)

**Goal**: Each connection optionally shows a low/medium/high occupancy indicator (1st/2nd class) when the API provides `capacity1st`/`capacity2nd`.
**Depends on**: Phase 4
**Deletability**: Feature lives in `app/src/features/occupancy/` (pure `occupancyLook` mapper + `OccupancyIndicator` component). Core touch-points: an additive nullish `capacity1st`/`capacity2nd` on `ConnectionSchema` in `api/types.ts` (marked) + a single marked render block in `ConnectionCard.tsx`. The indicator renders ONLY when data is present (the API often returns empty). Delete folder + marked lines to remove.
**Success Criteria**:

  1. When `capacity2nd` (and/or `capacity1st`) is present, the card shows a compact occupancy indicator (low/medium/high) with an accessible label.
  2. When capacity data is absent/empty (the common case), nothing is shown — no layout shift, no placeholder.
  3. Feature is fully removable via the deletable pattern; the schema addition is additive and optional.

### Phase 10: Trip Calendar export — .ics (OPTIONAL / deletable — isolated on `feature/trip-calendar`)

**Goal**: From a selected trip the user can press "Add to calendar" to download a valid `.ics` file for the journey (start = departure, end = arrival, summary = A→B, description = legs).
**Depends on**: Phase 4
**Deletability**: Feature lives in `app/src/features/calendar/` (pure `buildTripIcs` generator + `downloadIcs` + `AddToCalendarButton`). The only core touch-point is a single clearly-marked block in `DetailPanel.tsx` beside the map/weather buttons. Delete folder + marked lines to remove.
**Success Criteria**:

  1. An "Add to calendar" button appears in the selected-trip detail panel.
  2. Pressing it downloads a spec-valid `.ics` (VCALENDAR/VEVENT, DTSTART/DTEND in UTC, SUMMARY, DESCRIPTION) for the trip.
  3. The event times match the trip's real departure/arrival; the file opens in common calendar apps.
  4. Feature is fully removable via the deletable pattern.


## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Project Scaffold + Typed API Client | 3/3 | Complete    | 2026-07-07 |
| 2. Ranking / Scoring Core | 3/3 | Complete    | 2026-07-07 |
| 3. Search UI + Autocomplete | 3/3 | Complete    | 2026-07-08 |
| 4. Results UI (ranked list + expandable legs) | 4/4 | Complete    | 2026-07-08 |
| 5. Resilience + Ship | 3.5/4 | Code complete (live deploy deferred) | 2026-07-08 |
| 6. Trip Map (optional, branch `feature/trip-map`) | 3/3 | Kept (merged to main) | 2026-07-08 |
| 7. Trip Weather (optional, branch `feature/trip-weather`) | 3/3 | Kept (merged to main) | 2026-07-08 |
| 8. Trip Realtime — delays + platform (optional, `feature/trip-realtime`) | 1/1 | Kept (merged to main) | 2026-07-08 |
| 9. Trip Occupancy — crowding (optional, `feature/trip-occupancy`) | 1/1 | Kept (merged to main) | 2026-07-08 |
| 10. Trip Calendar — .ics export (optional, `feature/trip-calendar`) | 1/1 | Kept (merged to main) | 2026-07-08 |
