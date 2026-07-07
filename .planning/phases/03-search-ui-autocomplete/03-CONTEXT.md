# Phase 3: Search UI + Autocomplete - Context

**Gathered:** 2026-07-07
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase delivers the **search input surface** — the UI where a user specifies a
journey (start, destination, when, and direction) through a validated, autocomplete-driven
form and submits a real search. It is the project's first user-visible, interactive slice.

**Build-order note:** Phase 3 is built BEFORE Phase 2 (ranking core) and Phase 4 (results UI)
to get a checkable UI sooner. Phase 3 depends only on the Phase 1 API client.

**In scope:**
- Persistent top search bar with From/To station inputs (autocomplete), a ⇅ swap button,
  a native date/time input, and a "Leave at | Arrive by" segmented toggle.
- Station autocomplete driven by the Phase 1 `locations(query)` API via TanStack Query.
- Client-side validation and submit wiring.
- A THROWAWAY debug results panel (see D-14) so the search→API flow is verifiable now.

**Out of scope (later phases):**
- The ranked results list, "Simplest" badge, mode icons, per-leg expansion, master-detail
  layout — all Phase 4.
- The ranking/scoring engine — Phase 2.
- Full loading/empty/error resilience polish — Phase 5 (basic inline autocomplete states
  are in scope here; app-wide resilience is not).

</domain>

<decisions>
## Implementation Decisions

### Layout & visual style
- **D-01:** Persistent **top search bar** — inputs sit in a compact bar across the top; the
  area below is reserved for results (Phase 4's list-left / detail-right layout). Search
  stays visible while browsing results (SBB / Google Maps pattern).
- **D-02:** **Swiss/SBB-inspired** visual direction: clean white surfaces, **Swiss red**
  (~`#EB0000`) as the primary accent, strong typography, generous whitespace. Extends the
  red/slate palette already in `app/src/App.tsx`. Tailwind v4 (CSS-first, already configured).

### Autocomplete behavior
- **D-03:** Each suggestion shows **name + station-type icon + a region/canton hint when
  helpful** (to disambiguate same-named stops). If the API response lacks a clean region
  field, the planner may derive/omit the hint gracefully — name + icon is the floor.
- **D-04:** **300ms debounce, minimum 2 characters** before querying (quota protection for
  the ~1000 req/day limit). Reuse Phase 1's TanStack Query caching + dedup.
- **D-05:** Autocomplete shows **inline status inside the dropdown**: "Searching…" while
  loading, "No stations found" when empty, and a subtle error line if the `locations` call
  fails. (This is autocomplete-local UX, distinct from Phase 5's app-wide resilience.)
- **D-06:** Selecting a suggestion stores the **stable station identifier** (not free text) —
  required by SEARCH-01/02 success criteria.
- **D-07:** Combobox must be **keyboard-navigable and ARIA-correct** (arrow keys, enter,
  escape; proper roles/labels).

### Date/time & direction control
- **D-08:** **Native HTML date/time input**, defaulting to **now**. Zero dependencies,
  mobile-friendly, accessible for free.
- **D-09:** **Segmented toggle** "Leave at | Arrive by" next to the date/time, clearly
  indicating the active mode (maps to the API's departure vs `isArrivalTime`).
- **D-10:** **⇅ swap button between the From/To inputs** (circular icon button, classic
  transit pattern) — one click swaps start and destination.

### Validation & submit
- **D-11:** Validate **on submit** with **inline messages** next to the offending field
  (empty From/To, or From == To). Do not nag while typing.
- **D-12:** **Search button disabled** until both fields hold a selected station id.
- **D-13:** Form state managed with `useReducer` (per ROADMAP plan hint 03-03) — from id,
  to id, datetime, leave/arrive mode, validation state.

### Submit behavior (throwaway, verification-only)
- **D-14:** On a valid submit, **actually call the real connections API** (Phase 1
  `connections(...)`) and render a **minimal raw debug list** (departure / arrival /
  duration per connection) below the search bar. This is **THROWAWAY** — its only purpose
  is to prove the end-to-end search→API flow works now, since Phase 4 (ranked master-detail
  results) and Phase 2 (ranking) don't exist yet. Phase 4 REPLACES this panel entirely.
  Keep it isolated (e.g. a `DebugResults` component + a minimal fetch) so it's trivial to
  delete. Do NOT invest in styling, ranking, or per-leg detail here.

### the agent's Discretion
- Exact component file split, hook names (the ROADMAP suggests `useStationAutocomplete`,
  `StationInput`, `DateTimePicker`), Tailwind class specifics, icon set choice.
- How the region/canton hint is derived from the `Station` shape (or omitted if unavailable).
- Precise ARIA combobox implementation details.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase scope & requirements
- `.planning/ROADMAP.md` §"Phase 3: Search UI + Autocomplete" — goal, SEARCH-01…06, 4 success criteria, plan hints (03-01/02/03).
- `.planning/REQUIREMENTS.md` — SEARCH-01 through SEARCH-06.

### Phase 1 assets to build on
- `app/src/api/locations.ts` — `locations(query): Promise<Station[]>` autocomplete API (drives the combobox).
- `app/src/api/connections.ts` — `connections(...)` for the throwaway debug panel (D-14).
- `app/src/api/types.ts` — `Station`, `Connection`, `Section` Zod types.
- `app/src/queryClient.ts` — configured TanStack Query client (caching + dedup already tested).
- `app/src/App.tsx` + `app/src/index.css` — current shell + Tailwind v4 setup / palette to extend.
- `.planning/phases/01-project-scaffold-typed-api-client/01-VERIFICATION.md` — verified API facts (params, encoding, rate-limit handling).

### Downstream awareness
- `.planning/phases/02-ranking-scoring-core/02-CONTEXT.md` — the ranking engine + `{ best, all }` contract Phase 4 will use (informs why the D-14 panel is throwaway).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `locations(query)` — typed station search; wrap in a debounced TanStack Query hook.
- `connections(...)` — typed connection search; used minimally by the throwaway debug panel.
- `queryClient.ts` — TanStack Query provider already set up (Phase 1 tested cache dedup).
- Tailwind v4 + the SBB-ish red/slate palette seed in `App.tsx`.

### Established Patterns
- Direct browser API calls (CORS open, no backend). Zod-validated responses.
- Vitest 4 + RTL + MSW for tests (default reporter — no `--reporter=basic`).
- Strict TypeScript 6; small focused modules.

### Integration Points
- New UI mounts in `App.tsx`, replacing the placeholder card.
- Autocomplete consumes `app/src/api/locations.ts`; debug panel consumes `app/src/api/connections.ts`.

</code_context>

<specifics>
## Specific Ideas

- UX references: **SBB app** and **Google Maps** transit search — persistent search bar,
  ⇅ swap between From/To, segmented Leave/Arrive, native-feeling date/time.
- Swiss red primary accent (~`#EB0000`) on clean white; strong type; generous whitespace.

</specifics>

<deferred>
## Deferred Ideas

- **Ranked results list, "Simplest" badge, mode icons, per-leg expansion, master-detail
  layout** → Phase 4 (RESULT-01/02/03, RESULT-04). The D-14 debug panel is a throwaway
  stand-in, explicitly NOT this.
- **±12h earlier/later browsable window (RESULT-05)** → future data-fetching phase.
- **App-wide loading/empty/error resilience polish** → Phase 5 (RESIL-01). Only
  autocomplete-local inline states (D-05) are in scope now.

</deferred>

---

*Phase: 3-Search UI + Autocomplete*
*Context gathered: 2026-07-07*
