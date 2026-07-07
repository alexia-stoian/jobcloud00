# Phase 4: Results UI (ranked list + expandable legs) - Research

**Researched:** 2026-07-07
**Domain:** React 19 results UI + multi-call time-window data fetching over transport.opendata.ch (TanStack Query 5), master-detail rendering, MSW/RTL testing
**Confidence:** HIGH

## Summary

This is a **rendering + fetching** phase, not a logic phase. Phase 2's `rankConnections`
already produces the exact `{ best, all }` contract (with a self-contained per-leg
`breakdown`) the UI needs, and Phase 3's search bar already emits `submittedParams`. The only
genuinely non-trivial work is (1) a `±12h` window-stitching data hook, because the API returns
a small page per call and **caps `page` at 0–3**, and (2) rendering the master-detail UI within
the established Swiss/SBB + accessibility conventions.

The single most important discovery: **`page` is documented as `0 – 3` only** (four pages max)
and `limit` is `1 – 16` (default 4) `[VERIFIED: transport.opendata.ch/docs.html]`. Four pages
cannot cover a ±12h window on any realistic corridor, so the `page` parameter is **not** a
viable window-paging mechanism. The reliable strategy is a **datetime cursor**: walk forward
with `isArrivalTime=0` anchored on the latest returned departure, and walk backward with
`isArrivalTime=1` anchored on the earliest returned arrival, using `limit=16` to minimize call
count, with a defensive per-direction call cap and dedup.

**Primary recommendation:** Build a single `useQuery` whose `queryFn` performs the entire
bidirectional cursor-paged ±12h fetch internally (sequential, cursor-dependent), returns one
de-duplicated `Connection[]`, and is cached as one entry keyed on the search params. Memoize
`rankConnections` over that array. Render an accessible listbox (master) + region (detail),
auto-select the best trip, and auto-scroll the requested-time boundary to the top with a
`useLayoutEffect` DOM side effect (no `setState` → does not trip `react-hooks/set-state-in-effect`).
Extend `SectionBreakdown` with `departurePlatform`/`arrivalPlatform` for the Gleis chip. No new
dependencies.

## User Constraints (from CONTEXT.md)

### Locked Decisions

**±12h window fetching (RESULT-05)**
- **D-01:** After a search submit, fetch the **full ±12h window** (12h before → 12h after the
  requested time) in batched API calls, show a minimal loading indicator, then render the whole
  chronological list at once. The API returns a limited page per call, so the hook pages backward
  and forward (using `datetime` + `isArrivalTime` and the earliest/latest returned connection as
  the next cursor) until the ±12h bounds are covered or no new trips come back.
- **D-02:** Respect the ~1000 req/day quota by **caching aggressively** (TanStack Query, reuse
  Phase 1 `queryClient`) and de-duplicating overlapping connections across pages (dedupe by a
  stable key, e.g. first-section departureTimestamp + last-section arrivalTimestamp + line). Bound
  the number of paging calls defensively so a sparse route cannot loop unbounded.
- **D-03:** The window is ranked as ONE set: feed every de-duplicated connection to
  `rankConnections`; `best` = the single global best across the whole window; `all` = chronological.
  This is exactly the `{ best, all }` contract Phase 2 already produces.

**List positioning & highlight (RESULT-01, RANK-03)**
- **D-04:** When results render, **auto-scroll so the requested time sits at the top** of the
  visible list — past trips above (scroll up), future trips below (SBB behavior). Browsable by
  scrolling; no separate earlier/later buttons.
- **D-05:** The single global **best** trip is marked with a **"Simplest"** badge plus its
  distinct-mode count, wherever it falls chronologically (NOT moved to the top — chronology
  preserved, badge marks it in place). Satisfies RANK-03.
- **D-06:** The score is NEVER shown (Phase 2 D-04). Cards show real travel time, #changes, modes.

**Master-detail layout (RESULT-04)**
- **D-07:** Desktop/wide: **list left, detail panel right**. Narrow/mobile: tapping a trip opens
  the detail as a **full-screen view with a back button**. Responsive breakpoint switches modes.
- **D-08:** On results load, the **best (Simplest) trip is auto-selected** so the detail panel is
  never empty on first render. Selecting another trip swaps the detail content.

**Card summary & leg detail (RESULT-02, RESULT-03)**
- **D-09:** Each `ConnectionCard` summarizes: departure time, arrival time, total duration (via
  `formatDuration`), number of changes (`transfers`), and a **mode icon group** showing the
  distinct counted modes in order. Walk shown as a subtle indicator but not counted (Phase 2 D-09).
- **D-10:** The detail panel renders the Phase 2 per-trip **`breakdown`** (D-13) directly — every
  section in order: mode tag + line, from/to station names, real dep/arr times, per-leg duration,
  walking segments with durations, and platform/Gleis when present. No re-derivation.

**Mode icons**
- **D-11:** **Reuse and extend the Phase 3 SVG icons** (`features/search/icons.tsx`) to also cover
  BOAT, CABLE, and a generic OTHER, plus a walk glyph. Map `ModeClass` → icon.

### the agent's Discretion
- Exact component/file split within `features/results/` and the data-fetching hook location.
- The responsive breakpoint value and precise Tailwind styling (follow Phase 3 Swiss/SBB
  direction: white surface, Swiss-red `#EB0000` accents).
- Paging batch size, the defensive call cap, and the exact dedupe key.
- Whether the window hook is one hook or composed (fetch + rank memoization).

### Deferred Ideas (OUT OF SCOPE)
- **Loading skeletons / empty vs error states / retry** — Phase 5 (RESIL-01). Phase 4 uses a
  minimal loading indicator only.
- **INSIGHT-01 (fastest-vs-recommended "+N min" honesty delta)** — v2.
- **INSIGHT-02 (interactive route map)** — v2.
- **CONV-01/02/03 (favorites, recent searches, explicit earlier/later paging)** — v2.

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| RESULT-01 | Ranked list, best first | `rankConnections().all` is chronological with `best` flagged in place (D-05); list rendered as accessible listbox. See Architecture Patterns. |
| RESULT-02 | Card summary: dep/arr, duration, #changes, mode icons | `RankedTrip` exposes `departureTimestamp`/`arrivalTimestamp`/`durationMinutes`/`transfers`; `extractModes()` for the icon group; `formatDuration` for display. See Code Examples §Card. |
| RESULT-03 | Expand to per-leg detail (stops, times, line/mode, walk) | `RankedTrip.breakdown` (`SectionBreakdown[]`) is self-contained. Platform gap resolved below (Don't Hand-Roll / §Platform). |
| RESULT-04 | Master-detail (list left / detail right) | CSS-first two-column at `md`, single column below; JS state only for narrow full-screen nav. See Architecture Patterns §Master-Detail. |
| RESULT-05 | ±12h window, one global best, chronological | Bidirectional datetime-cursor paging hook (see §±12h Window Paging). `rankConnections` over the whole set (D-03). |
| RANK-03 | Rank-1 marked "Simplest" | `RankedTrip.isBest` → the single badge (D-05). |

## Architectural Responsibility Map

This is a **client-only SPA** — direct browser calls to transport.opendata.ch, no backend/proxy
(`api/client.ts` BASE_URL is the public API; CORS enabled, no custom headers to avoid preflight).

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| ±12h window fetch + cursor paging | Browser (data hook) | External API | No backend exists; hook drives `connections()` directly. Quota managed client-side via TanStack Query cache. |
| Response caching / request dedup | Cache (TanStack Query) | Browser | Reuse Phase 1 `queryClient` (RESIL-02). Whole-window result cached as one entry. |
| Ranking `{ best, all }` | Browser (pure `lib/scoring`) | — | Phase 2 pure core; runs in-memory over the fetched window, memoized. |
| List / card / detail rendering | Browser (React components) | — | Presentation only; consumes `RankedTrip`. |
| Selection + keyboard nav | Browser (component state) | — | `useState` for selected trip id + roving tabindex; render-phase logic. |
| Auto-scroll to requested time | Browser (DOM, layout effect) | — | Post-layout DOM side effect; no server involvement. |
| Responsive layout switch | Browser (CSS `md:` + minimal JS) | — | Tailwind media utilities; JS only for narrow full-screen back-nav. |

## Standard Stack

No new libraries. Everything required is already installed and locked by Phase 1/3 (UI-SPEC:
"No new palette, no new type scale, no new dependency is introduced").

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `react` / `react-dom` | 19.2.7 | UI runtime | Project standard `[VERIFIED: app/package.json]` |
| `@tanstack/react-query` | 5.101.2 | Fetch caching + dedup for the window hook (RESIL-02) | Already the app's data layer; `queryClient` preconfigured `[VERIFIED: app/package.json, app/src/queryClient.ts]` |
| `tailwindcss` / `@tailwindcss/vite` | 4.3.2 | Styling (Swiss/SBB direction) | Phase 3 standard `[VERIFIED: app/package.json]` |
| `zod` | ^4.4.3 | Response validation (existing schemas) | Already validates `Connection` `[VERIFIED: app/package.json]` |

### Supporting (test only)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `vitest` | 4.1.10 | Test runner (default reporter) | All unit/component tests `[VERIFIED: app/package.json]` |
| `@testing-library/react` | 16.3.2 | Component/hook rendering | UI + hook tests `[VERIFIED]` |
| `@testing-library/user-event` | 14.6.1 | Realistic interaction (click/keydown) | Card selection + keyboard tests `[VERIFIED]` |
| `msw` | 2.14.6 | Mock the API offline | Window-paging + UI tests (existing harness) `[VERIFIED]` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Single `useQuery` doing internal paging | `useInfiniteQuery` (bidirectional) | Infinite query is user-driven (`fetchNextPage`); eager full-window prefetch in both directions requires effect-driven auto-advancing, adds complexity, and fights the "rank the whole set at once" model (D-03). Reject. |
| Single `useQuery` | `useQueries` | Cursors are **dependent** (each page's cursor comes from the previous page's result) → cannot enumerate query list up front. Reject. |
| CSS-first responsive | JS `matchMedia`-driven layout | JS breakpoint needs `window.matchMedia` mocking in jsdom and duplicates what Tailwind `md:` does for free. Use CSS for the two-column↔single-column split; reserve JS state only for narrow full-screen back-nav. |

**Installation:** none — no new packages.

## Package Legitimacy Audit

**Not applicable.** This phase installs **no** external packages (UI-SPEC "no new dependency is
introduced"; all components hand-built with existing Tailwind + inline SVG). No registry blocks
consumed. No `npm install` in scope.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## ±12h Window Paging (RESULT-05, D-01/D-02) — the core research

### Verified API pagination semantics

From the official docs `[VERIFIED: transport.opendata.ch/docs.html]`, the `/v1/connections`
resource accepts:

| Param | Verified values | Notes |
|-------|-----------------|-------|
| `from`, `to` | station id or name (required) | App passes ids. |
| `date` | `YYYY-MM-DD` | |
| `time` | `hh:mm` | |
| `isArrivalTime` | `0` (default) or `1` | `1` → passed date/time is the **arrival** time (earlier connections). |
| `limit` | **`1 – 16`** (default `4`) | "If several connections depart at the same time they are counted as 1." |
| `page` | **`0 – 3`** (zero-based) | Only four pages exist. |

Confirmed empirically: the captured all-rail fixture contains exactly **4** connections
(the default `limit`) `[VERIFIED: app/src/test/fixtures/connections-all-rail.json]`.

**Critical conclusion:** `page` maxes out at 3 → at most 4 pages regardless of `limit`. Four
pages of ≤16 connections cannot span ±12h on a normal corridor. **Do not use `page` for window
coverage.** Use it, if at all, only as a within-anchor micro-page; the reliable window mechanism
is the **datetime cursor**.

### Recommended algorithm — bidirectional datetime cursor

Anchor time `T` = the user's requested `date`+`time` (from `submittedParams`). Convert to an
epoch bound: `T_epoch`, `lowerBound = T_epoch − 12h`, `upperBound = T_epoch + 12h`.

Use `limit = 16` on every call to minimize the number of requests.

**Forward walk (future, `isArrivalTime = 0`):**
1. Call `connections({ from, to, date, time, isArrivalTime: 0, limit: 16 })` — returns
   connections **departing at/after** `time`, ascending.
2. Accumulate + dedup. Let `L` = the **latest** departureTimestamp seen so far.
3. If `L >= upperBound` → stop (window covered forward).
4. Else set the next cursor to `L + 60s` (advance past the last departure to avoid re-returning
   it), convert back to `date`/`time`, and repeat from step 1.

**Backward walk (past, `isArrivalTime = 1`):**
1. Call `connections({ from, to, date, time, isArrivalTime: 1, limit: 16 })` — returns
   connections **arriving by** `time` (i.e. earlier ones).
2. Accumulate + dedup. Let `E` = the **earliest** departureTimestamp seen so far (use departure,
   not arrival, so the ±12h span is measured on departure consistently with the list ordering).
3. If `E <= lowerBound` → stop (window covered backward).
4. Else set the next cursor to `(earliest arrivalTimestamp) − 60s`, convert to `date`/`time`,
   keep `isArrivalTime: 1`, and repeat.

The initial forward call at `T` also seeds the "middle"; run backward from `T` separately. The
two result sets are merged and de-duplicated before ranking.

**Why this shape (not `page`):** the cursor advances by however far each page actually reaches,
so it self-adapts to route density (a sparse rural route needs 1–2 calls per direction; a dense
corridor needs more) instead of the fixed 4-page ceiling.

### Stop conditions (each direction) — all required

1. Cursor bound reached (`L >= upperBound` / `E <= lowerBound`).
2. A page returns **zero** connections.
3. A page returns **no new** connections after dedup (sparse-route / end-of-timetable guard — a
   route with hourly service that has run out will keep returning the same last few trips).
4. **Defensive call cap reached** (see below).

### Recommended constants (the agent's discretion — D-02)

```ts
const WINDOW_HOURS = 12
const PAGE_LIMIT = 16            // max the API allows → fewest calls
const MAX_CALLS_PER_DIRECTION = 12   // hard ceiling; typical routes use 2–4
```

Rationale for the cap: connections **between two specific stations** are far sparser than a
stationboard. `limit=16` at a 30-min effective headway covers ~8h per page, so 2–3 calls per
direction is typical; a very dense corridor might need more. `12` gives generous headroom while
guaranteeing a worst case of `1 + 2×12 = 25` calls per search — comfortably within the ~1000/day
quota for a demo, and the whole window is cached so a re-submit costs **0** calls within
`staleTime`. Tune down if quota pressure appears.

### De-duplication key (D-02)

Overlapping pages will re-return boundary connections. The `Connection` shape carries top-level
`from`/`to` checkpoints `[VERIFIED: app/src/api/types.ts]`. Build a stable key from:

```ts
function connectionKey(c: Connection): string {
  const dep = c.from.departureTimestamp ?? c.sections[0]?.departure.departureTimestamp ?? 'x'
  const arr = c.to.arrivalTimestamp ?? c.sections.at(-1)?.arrival.arrivalTimestamp ?? 'x'
  const line = c.sections[0]?.journey?.name ?? c.sections[0]?.journey?.category ?? 'w'
  return `${dep}|${arr}|${line}`
}
```

This is exactly D-02's "first-section departureTimestamp + last-section arrivalTimestamp + line".
Dedup into a `Map<string, Connection>` as pages arrive, then pass `[...map.values()]` to
`rankConnections` (which already sorts chronologically and does not mutate input
`[VERIFIED: app/src/lib/scoring/rank.ts]`).

### `date`/`time` cursor conversion (Europe/Zurich correctness)

Timestamps are **epoch seconds** `[VERIFIED: app/src/api/types.ts — departureTimestamp: number]`.
The API `date`/`time` are wall-clock in Zurich time. To convert an epoch cursor back to the
`date`/`time` the API expects, format in the `Europe/Zurich` zone (the app already treats the API
as Zurich-local; see `parseApiDateTime` normalizing the `+0200` offset in `duration.ts`
`[VERIFIED: app/src/lib/time/duration.ts]`). Use `Intl.DateTimeFormat('en-CA', { timeZone:
'Europe/Zurich', ... })` (en-CA yields `YYYY-MM-DD`) for the date and a `HH:mm` formatter for the
time — no new dependency, DST-safe because `Intl` handles the zone. `[ASSUMED]` — verify the exact
formatter output shape during implementation (see Assumptions Log A1).

## TanStack Query shape for the window (RESIL-02)

**Recommendation: one `useQuery`, internal paging in the `queryFn`.**

```ts
const windowQuery = useQuery({
  queryKey: ['connections-window', from, to, datetime, isArrivalTime],
  queryFn: () => fetchConnectionWindow({ from, to, datetime, isArrivalTime }),
  enabled: params !== null,
})
```

- **queryKey:** `['connections-window', from, to, datetime, isArrivalTime]` — every distinct
  search is one cache entry; identical re-submits are served from cache within `staleTime`
  (60s) and deduped by TanStack Query, honoring the quota (RESIL-02). This mirrors the existing
  `['connections', params]` pattern in `DebugResults.tsx` `[VERIFIED]`.
- **queryFn:** the async window-stitcher — runs both directional loops (sequential, because each
  cursor depends on the prior page), dedups, returns `Connection[]`. All the per-page
  `connections()` calls live **inside** the queryFn; they are not individually TanStack-cached,
  but the whole window is, which is the right granularity for "rank the set as one" (D-03).
- **Rank memoization:** `const ranked = useMemo(() => rankConnections(windowQuery.data ?? []),
  [windowQuery.data])`. `windowQuery.data` is referentially stable across renders while cached,
  so ranking runs once per fetched window.

**Optional optimization (not required):** to reuse overlapping page calls across *different*
searches, each page could go through `queryClient.fetchQuery(['connections', from, to, date,
time, isArrivalTime, page/limit], ...)` inside the stitcher. This adds per-page cache reuse but
also complexity; the dominant repeat (identical re-submit) is already handled by the window-level
cache. Recommend the simple direct-`connections()` version first.

**Composition (the agent's discretion — D-01/D-04 area):** a clean split is a pure async
`fetchConnectionWindow()` (network stitching, unit-testable via MSW without React) + a thin
`useConnectionWindow()` hook (the `useQuery` wrapper) + a `useConnections()`/`useMemo` rank layer.
This matches the ROADMAP plan split (04-01 hook, 04-02 rank+list).

## Auto-scroll to requested time (D-04)

The `react-hooks/set-state-in-effect` rule (from `eslint-plugin-react-hooks@7` recommended,
`[VERIFIED: app/eslint.config.js]`) forbids calling a state setter inside `useEffect`. **Scrolling
is a DOM side effect, not a state update** — a layout effect that only reads/writes DOM scroll
position is fully compliant.

**Approach:**
1. Compute (render-phase, no state) the index of the **boundary** — the first trip in `all` whose
   `departureTimestamp >= requestedEpoch`. Attach a ref to that card (or a data attribute).
2. In a `useLayoutEffect` (runs after DOM layout, before paint → no visible jump), set the scroll
   container's `scrollTop` so the boundary card sits at the top:
   ```ts
   useLayoutEffect(() => {
     const container = listRef.current
     const target = boundaryRef.current
     if (!container || !target) return
     container.scrollTop = target.offsetTop - container.offsetTop
   }, [scrollKey]) // scrollKey = a stable id of the current result set
   ```
   No `setState` here → rule not triggered.
3. **Run once per result set**, not on every render/selection: gate on a `scrollKey` derived from
   the search params (or `windowQuery.dataUpdatedAt`) so scrolling on selection changes does not
   fight the user. Do **not** put the "have I scrolled" flag in state (that would need an effect
   setState); either key the effect on `scrollKey` (React re-runs it only when the key changes) or
   store the last-scrolled key in a `useRef` and compare inside the effect.
4. Scroll the **container** (`scrollTop`), not `element.scrollIntoView()` — `scrollIntoView` can
   scroll ancestor scroll containers / the whole page (the search bar is `sticky top-0`), which is
   not wanted. Container `scrollTop` keeps the effect local to the list column.

## Platform / Gleis gap (#4)

**Problem:** `SectionBreakdown` currently lacks a platform field
`[VERIFIED: app/src/lib/scoring/rank.ts lines 28-36]`, but UI-SPEC §6 wants a `Gl. {platform}`
chip. `Checkpoint.platform` is `string | null` and is present on both `section.departure` and
`section.arrival` `[VERIFIED: app/src/api/types.ts CheckpointSchema]`.

**Minimal change:** add two fields to `SectionBreakdown` and populate them in `buildBreakdown`:

```ts
export interface SectionBreakdown {
  tag: SectionTag
  category: string | null
  fromName: string | null
  toName: string | null
  departureTimestamp: number | null
  arrivalTimestamp: number | null
  durationMinutes: number
  departurePlatform: string | null   // NEW
  arrivalPlatform: string | null     // NEW
}
// in buildBreakdown(section):
departurePlatform: section.departure.platform ?? null,
arrivalPlatform: section.arrival.platform ?? null,
```

`Checkpoint.platform` is already `string | null`, so `?? null` satisfies
`exactOptionalPropertyTypes: true` (the codebase's coerce-with-`?? null` convention
`[VERIFIED: 04-CONTEXT.md Established Patterns]`). **Graceful degrade:** the UI omits the chip when
the value is null (UI-SPEC: "silently omitted otherwise"). This is a non-breaking additive change;
existing `rank.test.ts` assertions on other fields are unaffected — but update any breakdown
snapshot/shape assertions.

## Mode-icon extension (D-11)

`icons.tsx` exports `Train`/`Tram`/`Bus`/`Pin` at a shared `baseProps` (24×24 viewBox,
`currentColor` stroke, `aria-hidden`) `[VERIFIED: app/src/features/search/icons.tsx]`. Add `Boat`,
`Cable`, `Other`, and a `Walk` glyph following the same `baseProps` pattern, then a mapper:

```ts
const MODE_ICON: Record<ModeClass, (p: IconProps) => JSX.Element> = {
  TRAIN: TrainIcon, BUS: BusIcon, TRAM: TramIcon,
  BOAT: BoatIcon, CABLE: CableIcon, OTHER: OtherIcon,
}
export function ModeIcon({ mode, ...p }: { mode: ModeClass } & IconProps) {
  return MODE_ICON[mode](p)
}
```

`ModeClass` is exactly `'TRAIN' | 'BUS' | 'TRAM' | 'BOAT' | 'CABLE' | 'OTHER'`
`[VERIFIED: app/src/lib/scoring/modes.ts]`; a `Record<ModeClass, …>` gives exhaustiveness for
free. WALK uses the walk glyph directly (display-only, never counted). Drive the card icon group
from `extractModes(connection)` (already order-stable, walk-excluded `[VERIFIED: modes.ts]`).

## Architecture Patterns

### System Architecture Diagram

```
 SearchBar (Phase 3)
   │  submittedParams { from, to, date, time, isArrivalTime }
   ▼
 useConnectionWindow(params)              ── TanStack Query (queryClient, RESIL-02)
   │   queryFn = fetchConnectionWindow    ── cache key: ['connections-window', from,to,datetime,isArr]
   │     ├─ forward loop  (isArrivalTime=0, cursor = latest departure + 60s)  ┐
   │     ├─ backward loop (isArrivalTime=1, cursor = earliest arrival − 60s)  ├─► connections() ─► /v1/connections
   │     └─ dedup Map<key, Connection>  (stop: bounds | empty | no-new | cap) ┘        (external API)
   │  Connection[]  (whole ±12h window, de-duplicated)
   ▼
 useMemo(rankConnections)  →  { best, all }   (Phase 2 pure core; ranks set as one, D-03)
   ▼
 ResultsRegion (master-detail)
   ├─ ResultsList (role=listbox)            ── all[], chronological; auto-scroll boundary→top (D-04)
   │    └─ ConnectionCard (role=option)     ── times, duration, transfers, ModeIcon group, Simplest badge (isBest)
   └─ DetailPanel (region)                  ── selected trip's breakdown[]: LegList timeline + Gleis chip
        selection state: useState(selectedId), default = best (D-08)
```

### Recommended Project Structure (the agent's discretion)

```
src/features/results/
├── useConnectionWindow.ts     # useQuery wrapper (queryFn = fetchConnectionWindow)
├── fetchConnectionWindow.ts   # pure async bidirectional cursor stitcher (unit-testable)
├── connectionKey.ts           # dedup key helper
├── useConnections.ts          # useMemo(rankConnections) over the window  (or fold into the hook)
├── ResultsRegion.tsx          # master-detail layout + selection state + narrow full-screen nav
├── ResultsList.tsx            # listbox + auto-scroll-to-boundary (useLayoutEffect)
├── ConnectionCard.tsx         # summary card + Simplest badge + mode-icon group
├── ModeIconGroup.tsx          # extractModes → ModeIcon[]
├── DetailPanel.tsx            # header + LegList
└── LegList.tsx                # breakdown[] timeline (transit vs walk vs Gleis chip)
```
Extend `features/search/icons.tsx` in place (D-11). Delete `features/search/DebugResults.tsx` and
its import in `SearchBar.tsx`; mount `ResultsRegion` where `DebugResults` was (SearchBar lines 8,
145 `[VERIFIED]`).

### Pattern: accessible single-select listbox (mirrors Phase 3 widgets)

UI-SPEC §Keyboard&ARIA: list = `role="listbox"` + `aria-label="Connections"` +
`aria-activedescendant={selectedId}`; each card = `role="option"` + unique `id` + `aria-selected`;
roving tabindex (active option `tabindex=0`, others `-1`); ↑/↓ move selection, Home/End jump,
Enter/Space open full-screen on narrow, Escape returns. Selection is `useState` (render-phase),
default = `best` id (D-08). This is the same accessible-widget convention Phase 3 established.

### Pattern: master-detail responsive (D-07)

CSS-first: a flex/grid container that is two columns at `md:` (`hidden md:block` / `md:flex`) and
one column below. The narrow "tap → full-screen detail + Back" is the only behavior needing JS
state (`viewMode: 'list' | 'detail'` on narrow). Keep the two-column↔single split in Tailwind so
component tests render both columns in the DOM without `matchMedia`.

### Anti-Patterns to Avoid
- **Using `page=0..N` to cover the window.** `page` maxes at 3; it cannot span ±12h. Use the
  datetime cursor.
- **`useInfiniteQuery` with effect-driven auto-`fetchNextPage`.** Fights D-03's "rank the whole
  set at once" and needs effect orchestration. Use one `useQuery`.
- **`element.scrollIntoView()` for D-04.** Can scroll the page/ancestors past the sticky search
  bar. Set the list container's `scrollTop` instead.
- **Setting a "did-scroll"/selection flag via setState inside `useEffect`.** Trips
  `react-hooks/set-state-in-effect`. Key the layout effect on a `scrollKey`, or compare a `useRef`.
- **Re-deriving leg detail in the UI.** `breakdown` is self-contained (D-10) — render it directly.
- **Counting or accenting WALK.** Walk is a display-only muted hint (D-09).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Request caching / dedup / in-flight coalescing | A custom cache/promise map | `useQuery` + shared `queryClient` | Already tuned for the quota (RESIL-02); staleTime/gcTime set. |
| Duration formatting | Ad-hoc `Math.floor(h/m)` | `formatDuration` | Handles the NaN sentinel + `1h 05min` shape `[VERIFIED: duration.ts]`. |
| Leg duration / whole-trip duration | Subtracting Date strings | `computeDurationMinutes` / `RankedTrip.durationMinutes` | Epoch-based, DST/timezone-safe; string is a fallback only. |
| Mode classification / distinct-mode set | Reading `connection.products` | `classifySection` / `extractModes` / `countDistinctTypes` | Category-driven, walk-excluded, order-stable `[VERIFIED: modes.ts]`. |
| Cursor date/time formatting in Zurich zone | Manual offset math | `Intl.DateTimeFormat({ timeZone: 'Europe/Zurich' })` | DST-safe, zero-dependency (verify output shape — A1). |
| Response validation | Trusting JSON shape | Existing Zod schemas via `connections()` | Nullable-defensive; already wraps failures as `ApiError`. |

**Key insight:** Phase 4 is almost entirely wiring existing pure cores to React. The one piece
with no existing helper — the ±12h stitcher — is the place to spend effort; everything else has a
tested primitive.

## Common Pitfalls

### Pitfall 1: Unbounded paging on a sparse route
**What goes wrong:** A route whose timetable ends before ±12h keeps returning the same last few
trips; a naive "loop until bound reached" never terminates.
**Why:** The cursor stops advancing once the API has no further trips.
**How to avoid:** Stop condition #3 (no *new* connections after dedup) **and** the
`MAX_CALLS_PER_DIRECTION` cap. Both are mandatory, not optional.
**Warning signs:** Test with a fixture that always returns the same page → the loop must exit via
no-new or cap, not spin.

### Pitfall 2: Off-by-one cursor causing infinite overlap
**What goes wrong:** Setting the next cursor exactly to the last departure re-returns that same
connection as the first of the next page → no progress.
**How to avoid:** Advance the cursor by ±60s past the boundary connection; rely on dedup to drop
any residual overlap.

### Pitfall 3: Timezone drift in the cursor
**What goes wrong:** Formatting the epoch cursor in the host/browser timezone (jsdom = UTC in
tests, local in browser) sends the API a wrong `date`/`time`, skewing the window.
**How to avoid:** Always format the cursor in `Europe/Zurich` (the API's wall-clock zone),
consistent with `parseApiDateTime`. Assert this in a unit test with a fixed epoch.

### Pitfall 4: Fake timers breaking async paging tests
**What goes wrong:** The autocomplete test needed `vi.useFakeTimers()` for its 300ms debounce and
had to switch to real timers before `waitFor` `[VERIFIED: useStationAutocomplete.test.ts]`. The
window hook has **no debounce** — mixing fake timers here causes the documented brittleness.
**How to avoid:** Use **real timers + `findBy*`/`waitFor`** throughout window/UI tests (the
`cache.test.tsx` pattern). Do not introduce fake timers.

### Pitfall 5: Empty `sections` / null timestamps
**What goes wrong:** Some connections have null `departureTimestamp` or empty `sections`; sorting
or keying on them throws or mis-sorts.
**How to avoid:** `rankConnections` already sorts null timestamps last `[VERIFIED: rank.ts
compareTimestampAsc]`; the dedup key falls back through `sections[0]` and a `'x'`/`'w'` sentinel.
The boundary-scroll index computation must tolerate nulls (treat null departure as "not the
boundary").

## Runtime State Inventory

Not a rename/refactor/migration phase — **omitted** (greenfield feature addition; only additive
code changes plus deletion of the throwaway `DebugResults.tsx`).

## Code Examples

### Window stitcher (shape)
```ts
// Source: derived from transport.opendata.ch/docs.html paging semantics + app/src/api/connections.ts
export async function fetchConnectionWindow(p: WindowParams): Promise<Connection[]> {
  const seen = new Map<string, Connection>()
  const anchor = toEpoch(p.date, p.time)               // Zurich-zone → epoch seconds
  const lower = anchor - WINDOW_HOURS * 3600
  const upper = anchor + WINDOW_HOURS * 3600

  // forward
  let cursor = anchor
  for (let i = 0; i < MAX_CALLS_PER_DIRECTION; i++) {
    const { date, time } = fromEpochZurich(cursor)
    const page = await connections({ from: p.from, to: p.to, date, time, isArrivalTime: 0, limit: PAGE_LIMIT })
    const before = seen.size
    for (const c of page) seen.set(connectionKey(c), c)
    if (page.length === 0 || seen.size === before) break          // empty | no-new
    const latest = maxDeparture(page)
    if (latest === null || latest >= upper) break                 // bound
    cursor = latest + 60
  }

  // backward (mirror, isArrivalTime: 1, cursor = earliestArrival − 60; stop when earliestDeparture <= lower)
  // ...

  return [...seen.values()]   // rankConnections sorts + flags best
}
```

### Card summary (fields to render — no score, D-06)
```tsx
// Source: app/src/lib/scoring/rank.ts (RankedTrip) + duration.ts (formatDuration)
<button role="option" aria-selected={selected} id={cardId}>
  <span className="text-[20px] font-semibold">{fmtTime(trip.departureTimestamp)} → {fmtTime(trip.arrivalTimestamp)}</span>
  <span className="text-slate-500">{formatDuration(trip.durationMinutes)} · {plural(trip.transfers, 'change')}</span>
  <ModeIconGroup modes={extractModes(trip.connection)} />
  {trip.isBest && <SimplestBadge count={trip.distinctTypes} />}
</button>
```

### MSW handler returning different windows per cursor (test)
```ts
// Source: app/src/test/msw/handlers.ts pattern + docs param semantics
server.use(http.get('https://transport.opendata.ch/v1/connections', ({ request }) => {
  const u = new URL(request.url)
  const isArr = u.searchParams.get('isArrivalTime') === '1'
  const time = u.searchParams.get('time')
  spy(time, isArr)                                    // assert cursor progression
  return HttpResponse.json(pickFixtureFor(time, isArr))  // synthesize page around the cursor
}))
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `page` param for deep pagination | It is capped `0–3`; use datetime cursor for large windows | current API | Window paging must be cursor-based. |
| `useInfiniteQuery` for any "more results" | Fine for user-driven infinite scroll; **not** for eager bidirectional full-window prefetch | TanStack Query v5 | Single `useQuery` + internal loop is simpler here. |
| `setState` in `useEffect` for post-render adjustments | Render-phase derivation / DOM-only effects | eslint-plugin-react-hooks 7 recommended | Auto-scroll must be a DOM-only layout effect. |

**Deprecated/outdated:** none relevant to this phase.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' })` yields `YYYY-MM-DD` and a paired `HH:mm` formatter yields the API `time` shape | ±12h Paging / Don't Hand-Roll | Wrong cursor date/time skews the window; verify with a fixed-epoch unit test at implementation. Low risk (well-documented Intl behavior) but unverified this session. |
| A2 | Backward paging via `isArrivalTime=1` with an arrival-time cursor reliably returns strictly-earlier connections on this API | ±12h Paging | If the API's `isArrivalTime` semantics differ in practice, backward coverage may stall (mitigated by stop condition #3 + cap). Validate against the live API or a captured backward fixture during 04-01. |
| A3 | `MAX_CALLS_PER_DIRECTION = 12` is generous enough for dense corridors within ±12h | ±12h Paging | Too low → window under-covered on very dense routes; too high → quota pressure. Tunable constant; observe real call counts in dev. |

## Open Questions

1. **Exact real-world call count per direction for a dense corridor (e.g. Zürich HB → Bern).**
   - What we know: `limit=16`, connections-between-two-stations are sparser than a stationboard.
   - What's unclear: real headway for direct+indirect options over 12h.
   - Recommendation: instrument the stitcher with a call counter in dev; confirm the cap is never
     hit on a normal route, adjust `MAX_CALLS_PER_DIRECTION` if it is.

2. **Whether a captured backward-paging fixture should be added to `test/fixtures/`.**
   - Recommendation: add one small synthetic fixture set (or a param-driven handler) so 04-01
     tests can assert both directions deterministically without live calls (A2).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node/npm + installed deps | build/test | ✓ | per `app/package.json` (all locked) | — |
| React 19 | UI | ✓ | 19.2.7 | — |
| @tanstack/react-query | window hook | ✓ | 5.101.2 | — |
| Vitest + RTL + MSW | tests | ✓ | 4.1.10 / 16.3.2 / 2.14.6 | — |
| transport.opendata.ch `/v1/connections` | live data | ✓ (public, CORS enabled) | v1 | MSW fixtures for tests |

No missing dependencies. No new packages. All feature work is additive code within the existing
`app/`.

## Validation Architecture

`workflow.nyquist_validation` not disabled → section included.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.10 (default reporter, `globals: true`, jsdom) `[VERIFIED: app/vite.config.ts]` |
| Config file | `app/vite.config.ts` (`test` block); setup `app/src/test/setup.ts` (MSW node server, no default handlers) |
| Quick run command | `cd app; npx vitest run <path>` |
| Full suite command | `cd app; npm test` (`vitest run`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RESULT-05 | forward+backward cursor paging stitches window, dedups, respects cap/bounds | unit (async, real timers, MSW) | `npx vitest run src/features/results/fetchConnectionWindow.test.ts` | ❌ Wave 0 |
| RESULT-05 | hook exposes stitched+ranked window via one `useQuery` (cache reuse on re-submit) | hook (renderHook + MSW) | `npx vitest run src/features/results/useConnectionWindow.test.ts` | ❌ Wave 0 |
| RESULT-01 / RANK-03 | chronological list, exactly one "Simplest" badge on `isBest` | component (RTL + findBy) | `npx vitest run src/features/results/ResultsList.test.tsx` | ❌ Wave 0 |
| RESULT-02 | card shows dep/arr, duration, changes, mode icons; never the score | component | `npx vitest run src/features/results/ConnectionCard.test.tsx` | ❌ Wave 0 |
| RESULT-03 / RESULT-04 | click card → detail panel renders breakdown legs + walk durations + Gleis chip | component (userEvent) | `npx vitest run src/features/results/DetailPanel.test.tsx` | ❌ Wave 0 |
| RESULT-03 | `buildBreakdown` now carries `departure/arrivalPlatform` | unit (extend existing) | `npx vitest run src/lib/scoring/rank.test.ts` | ✅ extend |
| D-11 | `ModeIcon` maps every `ModeClass` | unit/component | `npx vitest run src/features/search/icons.test.tsx` (new) | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run <the file(s) touched>`
- **Per wave merge:** `cd app; npm test`
- **Phase gate:** full suite green + `npm run lint` clean (eslint incl. `react-hooks/set-state-in-effect`) before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `src/features/results/fetchConnectionWindow.test.ts` — paging/dedup/cap/bounds (RESULT-05); add a param-driven MSW handler or synthetic-connection builder.
- [ ] `src/features/results/useConnectionWindow.test.ts` — cache reuse on identical re-submit (RESIL-02).
- [ ] `src/features/results/ResultsList.test.tsx`, `ConnectionCard.test.tsx`, `DetailPanel.test.tsx` — UI (RESULT-01/02/03/04, RANK-03).
- [ ] `src/features/search/icons.test.tsx` — `ModeIcon` exhaustiveness (D-11).
- [ ] Extend `src/lib/scoring/rank.test.ts` for the new platform fields.
- [ ] Consider a small backward-paging fixture/handler (Open Question 2). No framework install needed — harness already exists.

## Security Domain

`security_enforcement` not disabled → included. This is a **read-only, client-only** feature over
a public GET API; attack surface is minimal.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No auth; public API |
| V3 Session Management | no | No sessions |
| V4 Access Control | no | No protected resources |
| V5 Input Validation | yes | Zod schemas validate every response (`connections()` → `ConnectionsResponseSchema`); all query params percent-encoded by `buildUrl` `[VERIFIED: api/client.ts]` |
| V6 Cryptography | no | HTTPS transport only (`https://transport.opendata.ch/v1`); no app crypto |

### Known Threat Patterns for a client SPA over a public GET API
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Untrusted API JSON (nullable/missing fields, injected strings) | Tampering | Zod validation (already) + defensive nullable handling in breakdown/keys |
| XSS via station/line names rendered in the UI | Tampering | React escapes text by default; **never** `dangerouslySetInnerHTML` for API strings |
| Query corruption / request splitting via names with spaces/umlauts | Tampering | `buildUrl` percent-encodes all params `[VERIFIED]` |
| Quota exhaustion (self-DoS via unbounded paging) | DoS | Call cap + dedup stop conditions + TanStack Query caching (RESIL-02) |

## Sources

### Primary (HIGH confidence)
- `transport.opendata.ch/docs.html` — `/connections` request params (`limit 1–16` default 4,
  `page 0–3`, `isArrivalTime 0/1`, `date`/`time` formats), CORS/no-custom-headers note. Fetched
  and parsed 2026-07-07.
- Codebase (read directly 2026-07-07): `api/types.ts`, `api/connections.ts`, `api/client.ts`,
  `queryClient.ts`, `lib/scoring/rank.ts`, `lib/scoring/modes.ts`, `lib/time/duration.ts`,
  `features/search/{SearchBar,icons,useStationAutocomplete,DebugResults}.tsx`,
  `test/{setup.ts,cache.test.tsx,msw/handlers.ts}`, `vite.config.ts`, `eslint.config.js`,
  `package.json`, `connections-all-rail.json` fixture.
- Phase docs: `04-CONTEXT.md`, `04-UI-SPEC.md`, `ROADMAP.md`, `REQUIREMENTS.md`.

### Secondary (MEDIUM confidence)
- TanStack Query v5 shape recommendation (single `useQuery` vs infinite/queries) — reasoned from
  the caching/quota goals and the codebase's existing `useQuery` pattern.

### Tertiary (LOW confidence)
- `Intl.DateTimeFormat` Zurich cursor formatting exact output (A1) — training knowledge, verify at
  implementation.
- Backward-paging `isArrivalTime=1` behavior in practice (A2) — validate against live/fixture.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions verified against `package.json`; no new deps.
- API pagination semantics: HIGH — verified against official docs + observed fixture default of 4.
- Architecture / hook shape: HIGH — grounded in existing verified patterns.
- Cursor date/time formatting + backward semantics: MEDIUM/LOW — A1/A2 flagged for implementation
  verification.
- Pitfalls & testing: HIGH — derived from verified existing test conventions.

**Research date:** 2026-07-07
**Valid until:** 2026-08-06 (stable; re-verify the `/connections` `page`/`limit` bounds if the API
changes, and confirm A1/A2 during 04-01).
