# Requirements: SwissRoute — Multimodal Route Finder

**Defined:** 2026-07-07
**Core Value:** Given a start, destination, date, and time, surface the connection that best balances simplicity (fewest different modes of transport) with travel time — automatically.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Search & Input

- [ ] **SEARCH-01**: User can enter a start place and receive autocomplete station/stop suggestions from the API
- [ ] **SEARCH-02**: User can enter a destination and receive autocomplete station/stop suggestions
- [ ] **SEARCH-03**: User can swap start and destination with a single action
- [ ] **SEARCH-04**: User can pick a date and time for the journey (defaults to now)
- [ ] **SEARCH-05**: User can toggle whether the chosen time means "Leave at" (departure) or "Arrive by" (arrival)
- [ ] **SEARCH-06**: User can submit a search and see results, with validation preventing empty/invalid submissions

### Ranking

- [ ] **RANK-01**: App ranks connections using a fixed formula that minimizes the number of distinct transport types, with travel duration as the blend/tiebreaker
- [ ] **RANK-02**: App normalizes API category codes into transport types (e.g. IC/IR/S → train) and excludes walking legs from the distinct-mode count
- [ ] **RANK-03**: The recommended (rank-1) option is visually marked as the "Simplest" choice

### Results

- [ ] **RESULT-01**: User sees a ranked list of connection options with the best option first
- [ ] **RESULT-02**: Each option summarizes departure/arrival times, total duration, number of changes, and the transport modes involved (with mode icons)
- [ ] **RESULT-03**: User can click a connection to expand it and see each individual leg (stops, departure/arrival times, line/mode per leg, and walking segments)
- [ ] **RESULT-04**: Results use a master-detail layout — a scrollable trip list on the left; clicking a trip opens a detail panel on the right showing its full leg-by-leg breakdown including real walking segments with their durations
- [ ] **RESULT-05**: App fetches and displays trips spanning a ±12h window around the requested time (SBB-style earlier/later browsing); one global best trip (best score across the whole window) is highlighted, while all trips are listed chronologically

### Resilience

- [ ] **RESIL-01**: App shows distinct loading, empty (no connections found), and error states
- [x] **RESIL-02**: App shapes requests to respect the API rate limit (debounced autocomplete + response caching)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Convenience

- **CONV-01**: User can save favorite routes/stations (browser local storage)
- **CONV-02**: User sees recent searches for quick re-run
- **CONV-03**: User can page through earlier/later connections

### Insight

- **INSIGHT-01**: User can see the pure-fastest route alongside the recommended one ("+N min vs fastest" honesty delta)
- **INSIGHT-02**: User sees an interactive map of the selected route

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| User accounts / authentication | MVP is a stateless public tool; no login needed |
| Backend server | Official API is CORS-enabled and called directly from the browser |
| User-facing speed/simplicity weight slider | Contradicts the fixed-formula decision; app decides automatically |
| Ticketing, fares, purchasing | Outside the API's routing/timetable scope |
| Non-Swiss / international journeys | Data source is Swiss public transport |
| Real-time occupancy & live disruption alerts | Deferred; adds complexity beyond core value |
| Native mobile apps | Web-first (responsive) only |
| Multi-language (i18n) UI | Deferred; single-language UI for MVP |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| SEARCH-01 | Phase 3 | Pending |
| SEARCH-02 | Phase 3 | Pending |
| SEARCH-03 | Phase 3 | Pending |
| SEARCH-04 | Phase 3 | Pending |
| SEARCH-05 | Phase 3 | Pending |
| SEARCH-06 | Phase 3 | Pending |
| RANK-01 | Phase 2 | Pending |
| RANK-02 | Phase 2 | Pending |
| RANK-03 | Phase 4 | Pending |
| RESULT-01 | Phase 4 | Pending |
| RESULT-02 | Phase 4 | Pending |
| RESULT-03 | Phase 4 | Pending |
| RESULT-04 | Phase 4 | Pending |
| RESULT-05 | TBD (data-fetching + results UI) | Pending |
| RESIL-01 | Phase 5 | Pending |
| RESIL-02 | Phase 1 | Complete |

**Coverage:**

- v1 requirements: 16 total
- Mapped to phases: 15 (RESULT-05 pending phase placement)
- Unmapped: 1 (RESULT-05 — needs a data-fetching/pagination phase for the ±12h window)

---
*Requirements defined: 2026-07-07*
*Last updated: 2026-07-07 — added RESULT-04 (master-detail layout) and RESULT-05 (±12h browsable window)*
