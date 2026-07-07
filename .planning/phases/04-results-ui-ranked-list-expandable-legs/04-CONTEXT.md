# Phase 4: Results UI (ranked list + expandable legs) - Context

**Gathered:** 2026-07-07
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase delivers the **results experience**: the SBB-style browsable list of ranked
connections (the payoff that makes the Phase 2 scoring engine and Phase 3 search UI visible
and clickable in the browser). It wires the search params from `SearchBar` (Phase 3) through
a new ±12h data-fetching layer into `rankConnections` (Phase 2) and renders a master-detail
results UI.

**In scope:**
- A ±12h data-fetching hook that stitches many API calls (backward + forward around the
  requested time) into one connection set, TanStack Query-cached and rate-limit-aware.
- Memoized ranking of that window via `rankConnections` → `{ best, all }`.
- A ranked, chronological results list with the single global best trip highlighted as
  "Simplest" (RESULT-01, RANK-03).
- Per-option summary cards: departure/arrival, total duration, #changes, mode icon group
  (RESULT-02).
- Master-detail layout: scrollable trip list on the left, detail panel on the right;
  responsive collapse to full-screen detail on narrow screens (RESULT-04).
- Expandable per-leg detail: stops, times, line/mode per leg, walking segments with real
  durations, platform/Gleis when present (RESULT-03).
- Replacing the throwaway `DebugResults` panel from Phase 3 (D-14 of Phase 3).

**Out of scope (later phases):**
- Loading skeletons, empty vs no-connection vs error states, retry/backoff — Phase 5
  (RESIL-01). (Phase 4 shows a minimal loading indicator only so the ±12h fetch is not
  invisible; polished resilience states are Phase 5.)
- Static build + deploy — Phase 5.
- Any change to the scoring formula or taxonomy (locked in Phase 2).
- Map view, favorites, recent searches, fastest-vs-recommended honesty delta — v2.

</domain>

<decisions>
## Implementation Decisions

### ±12h window fetching (RESULT-05)
- **D-01:** After a search submit, fetch the **full ±12h window** (12h before → 12h after the
  requested time) in batched API calls, show a minimal loading indicator, then render the
  whole chronological list at once. The API returns a limited page per call, so the hook
  pages backward and forward (using `datetime` + `isArrivalTime` and the earliest/latest
  returned connection as the next cursor) until the ±12h bounds are covered or no new trips
  come back.
- **D-02:** Respect the ~1000 req/day quota by **caching aggressively** (TanStack Query,
  reuse Phase 1 `queryClient`) and de-duplicating overlapping connections across pages
  (dedupe by a stable key, e.g. first-section departureTimestamp + last-section
  arrivalTimestamp + line). Bound the number of paging calls defensively so a sparse route
  cannot loop unbounded.
- **D-03:** The window is ranked as ONE set: feed every de-duplicated connection to
  `rankConnections`; `best` = the single global best across the whole window; `all` =
  chronological. This is exactly the `{ best, all }` contract Phase 2 already produces.

### List positioning & highlight (RESULT-01, RANK-03)
- **D-04:** When results render, **auto-scroll so the requested time sits at the top** of the
  visible list — past trips are above (scroll up to see earlier), future trips below (SBB
  behavior). The window is browsable by scrolling; no separate earlier/later buttons needed
  since the full ±12h is already loaded.
- **D-05:** The single global **best** trip is marked with a **"Simplest"** badge plus its
  distinct-mode count, wherever it falls chronologically in the list (it is NOT moved to the
  top — chronology is preserved, the badge marks it in place). This satisfies RANK-03.
- **D-06:** The score is NEVER shown (Phase 2 D-04). Cards show real travel time, #changes,
  and modes — not the internal score.

### Master-detail layout (RESULT-04)
- **D-07:** Desktop/wide: **list on the left, detail panel on the right**. Narrow/mobile:
  tapping a trip opens the detail as a **full-screen view with a back button**; the list and
  detail do not compete for width. Use a responsive breakpoint to switch between the two.
- **D-08:** On results load, the **best (Simplest) trip is auto-selected** so the detail
  panel shows content immediately (no empty placeholder on first render). Selecting another
  trip swaps the detail panel content.

### Card summary & leg detail (RESULT-02, RESULT-03)
- **D-09:** Each `ConnectionCard` summarizes: departure time, arrival time, total duration
  (via `formatDuration`), number of changes (`transfers`), and a **mode icon group** showing
  the distinct counted modes in order. Walk is shown as a subtle walk indicator but not
  counted (consistent with Phase 2 D-09).
- **D-10:** The detail panel renders the Phase 2 per-trip **`breakdown`** (D-13) directly —
  every section in order: mode tag + line, from/to station names, real departure/arrival
  times, per-leg duration, walking segments with their durations, and platform/Gleis when
  present. No re-derivation — the breakdown is already self-contained.

### Mode icons
- **D-11:** **Reuse and extend the Phase 3 SVG icons** (`features/search/icons.tsx`:
  train/tram/bus/pin) to also cover BOAT, CABLE, and a generic OTHER, so the visual language
  is consistent across search and results. Map `ModeClass` → icon.

### the agent's Discretion
- Exact component/file split within `features/results/` and the data-fetching hook location.
- The responsive breakpoint value and precise Tailwind styling (follow the Phase 3 Swiss/SBB
  visual direction: white surface, Swiss-red `#EB0000` accents).
- Paging batch size, the defensive call cap, and the exact dedupe key.
- Whether the window hook is one hook or composed (fetch + rank memoization).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### This phase
- `.planning/ROADMAP.md` §"Phase 4: Results UI" — goal, RESULT-01/02/03/04/05 + RANK-03, 5 success criteria.
- `.planning/REQUIREMENTS.md` — RESULT-01..05, RANK-03.

### Upstream assets to build on
- `app/src/lib/scoring/rank.ts` — `rankConnections(connections) → { best, all }`, `RankedTrip`,
  `SectionBreakdown` (per-leg detail already self-contained, D-13). **Primary consumer target.**
- `app/src/lib/scoring/modes.ts` — `ModeClass`/`SectionTag`, `classifySection` for icon mapping.
- `app/src/lib/time/duration.ts` — `formatDuration` for display, `computeDurationMinutes`.
- `app/src/api/connections.ts` — `connections(params: ConnectionParams)` client; `ConnectionParams`
  = `{ from, to, date?, time?, isArrivalTime?: 0|1, limit? }`. The ±12h hook drives this.
- `app/src/api/queryClient.ts` — shared TanStack Query client (reuse for caching, RESIL-02).
- `app/src/features/search/SearchBar.tsx` — emits `submittedParams`; Phase 4 consumes them.
  The throwaway `DebugResults.tsx` is DELETED and replaced this phase.
- `app/src/features/search/icons.tsx` — extend for BOAT/CABLE/OTHER (D-11).
- `app/src/features/search/useStationAutocomplete.ts` — reference pattern for a debounced
  TanStack Query hook (the window hook mirrors its structure).
- Phase 3 UI-SPEC + SUMMARY (`.planning/phases/03-search-ui-autocomplete/`) — Swiss/SBB visual
  direction, accessibility patterns, aria conventions to keep consistent.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `rankConnections` + `RankedTrip.breakdown` — the entire ranking + per-leg detail is done;
  Phase 4 is a rendering + fetching phase, not a logic phase.
- Phase 3 accessible-combobox and icon patterns — reuse for consistent UI.
- TanStack Query `queryClient` + the autocomplete hook pattern — template for the window hook.

### Established Patterns
- Pure `lib/` cores; feature folders under `src/features/`; Vitest 4 default reporter; RTL with
  real timers + `findBy*`; `exactOptionalPropertyTypes: true` (coerce with `?? null`);
  eslint `react-hooks/set-state-in-effect` forbidden (use render-phase adjust-on-prop-change).
- Tailwind v4; Swiss/SBB visual direction (white surface, `#EB0000` accents).

### Integration Points
- Input: `SearchBar` submittedParams (from/to ids, datetime, leave/arrive mode).
- Engine: `rankConnections` over the ±12h window.
- Output: master-detail results replacing `DebugResults`.
- Downstream: Phase 5 wraps this in loading/empty/error states + ship.

</code_context>

<specifics>
## Specific Ideas

- SBB Swiss app is the UX reference: browsable ±12h window with one highlighted best option;
  requested time at the top of the viewport; master-detail (list left, detail right); real
  walking segments shown with their durations.

</specifics>

<deferred>
## Deferred Ideas

- **Loading skeletons / empty vs error states / retry** — Phase 5 (RESIL-01). Phase 4 uses a
  minimal loading indicator only.
- **INSIGHT-01 (fastest-vs-recommended "+N min" honesty delta)** — v2.
- **INSIGHT-02 (interactive route map)** — v2.
- **CONV-01/02/03 (favorites, recent searches, explicit earlier/later paging)** — v2.

</deferred>

---

*Phase: 4 - Results UI (ranked list + expandable legs)*
*Context gathered: 2026-07-07*
