# SwissRoute — Multimodal Route Finder

## What This Is

A web app that helps people travel across Switzerland by finding how to get from
point A to point B using public transport. Unlike a pure "fastest route" planner,
it favours journeys that use the **fewest distinct transport types** (e.g. an
all-train trip over a train + bus + tram trip), using travel duration as the blend
and tiebreaker. It is for anyone travelling within Switzerland who wants a simpler,
less stressful journey without giving up too much speed.

## Core Value

Given a start, destination, date, and time, surface the connection that best
balances simplicity (fewest different modes of transport) with travel time —
automatically, with no tuning required from the user.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] User can search a journey by entering a start place and a destination
- [ ] Station/stop inputs offer autocomplete suggestions (e.g. "Zür" → "Zürich HB")
- [ ] User can pick a date and time for the journey
- [ ] User can toggle whether the chosen time means "Leave at" (departure) or "Arrive by" (arrival)
- [ ] App fetches connections from the official transport.opendata.ch API
- [ ] App ranks connection options using a fixed balanced formula that primarily minimizes the number of distinct transport types, with duration as the blend/tiebreaker
- [ ] Results show a ranked list of connection options with the best (recommended) option first
- [ ] Each result summarises departure/arrival times, total duration, and the transport modes involved (with mode icons)
- [ ] Clicking a connection expands it to reveal each individual leg (stops, times, line/mode per leg)
- [ ] App handles no-results, invalid input, and API errors gracefully

### Out of Scope

- User accounts / authentication — MVP is a stateless public tool; no login needed
- Saved favourite routes/stations — deferred to keep the first version focused
- Backend server — the official API is called directly from the browser
- Ticketing, fares, and purchasing — the API scope is routing/timetables, not sales
- Non-Swiss / international journeys — the data source is Swiss public transport
- Real-time seat/occupancy data and live disruption alerts — deferred
- Native mobile apps — web-first (responsive) only

## Context

- **Data source:** `transport.opendata.ch` (OpenTransportData / SBB-backed). The
  `/v1/connections` endpoint returns journeys with per-leg detail; `/v1/locations`
  provides station autocomplete. No API key required for basic usage; be mindful of
  rate limits.
- **Transport modes covered:** train, bus, tram, boat, cable car, and walking legs,
  as classified by the API's section/category fields.
- **"Fewest modes" definition:** minimize the count of *distinct transport types*
  used across a journey, not merely the number of transfers. Duration is the blend
  factor and tiebreaker.
- **Audience:** general public travelling within Switzerland; multilingual country,
  though UI language scope for MVP is a later decision.

## Constraints

- **Tech stack**: React + TypeScript, built with Vite — chosen for a fast, modern
  frontend with strong typing for API response models.
- **Architecture**: No backend — the frontend calls the public API directly, keeping
  the app simple to build and deploy as static assets.
- **Dependencies**: Availability and rate limits of `transport.opendata.ch` — the app
  must degrade gracefully if the API is slow or unavailable.
- **Data accuracy**: Route quality is bounded by what the official API returns; the
  app ranks/re-scores results but does not compute timetables itself.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Use transport.opendata.ch as the data source | Official, free, no API key, covers all Swiss public transport modes with per-leg detail | — Pending |
| Optimize for fewest distinct transport types, duration as tiebreaker | Matches the user's core intent ("least number of different modes of transport") | — Pending |
| Fixed balanced ranking formula (no user-facing slider) | User wants the app to decide the best route automatically | — Pending |
| Show ranked list; expand a connection on click to see each leg | User wants to inspect the individual steps of a chosen possibility | — Pending |
| React + TypeScript + Vite, no backend | Modern typed frontend; API is CORS-friendly and callable directly | — Pending |
| Include date/time input with Leave at / Arrive by toggle | User explicitly wants to specify when they travel, both directions | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-07-07 after initialization*
