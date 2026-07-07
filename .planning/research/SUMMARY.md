# Project Research Summary

**Project:** SwissRoute — Multimodal Route Finder
**Domain:** Client-only React SPA over a public transit REST API (transport.opendata.ch), deployed as static assets
**Researched:** 2026-07-07
**Confidence:** HIGH

## Executive Summary

SwissRoute is a **static, client-only React SPA** that finds Swiss public-transport
journeys and re-ranks them by an opinionated rule: **fewest distinct transport types
first, travel duration as the blend/tiebreaker**. Experts build this class of app as a
thin, well-layered frontend — there is *no backend of our own*. Research verified live
that `transport.opendata.ch` sends open CORS headers (`Access-Control-Allow-Origin: *`),
so the browser calls `/v1/locations` (autocomplete) and `/v1/connections` (journeys)
directly, with no proxy and no API key. The recommended stack is Vite + React 19 +
TypeScript with **TanStack Query** as the keystone for fetching/caching/dedup,
React Hook Form + Zod for the form, Tailwind v4 for styling, and Vitest + RTL + MSW for
tests. The product's differentiator is not a technology — it is a small, pure,
unit-testable **ranking/scoring core** that must be isolated from React and the network.

The recommended approach is "**pure domain core, imperative shell**": keep the network
edge (`api/`), the pure scoring logic (`lib/scoring/`, `lib/time/`), and the React UI
cleanly separated so the ranking formula stays trivially testable and evolvable. Almost
every feature besides the ranking is *table stakes* (autocomplete, swap, date/time +
leave/arrive toggle, ranked cards with mode icons, expandable legs with platform/walk
detail, and robust loading/empty/error states). Users implicitly compare everything to
SBB Mobile and search.ch, so missing table stakes makes the app feel broken. The one
thing that truly sets the product apart is making the "simpler journey" ranking
**legible and trustworthy** — via a "Simplest" badge, a visible distinct-mode count,
and (later) a duration-delta-vs-fastest signal.

The two dominant risks are both concrete and verified. First, the **rate limit
(~1000 req/day per IP, no rate-limit headers returned)** makes request-shaping a
functional requirement, not an optimization — hence TanStack Query, debounced
autocomplete, and caching are core. Second, the **ranking algorithm itself is the
highest-risk work**: the API's per-leg `category` is a fine-grained HAFAS code that must
be normalized to a coarse mode (an all-rail `IC→IR→S` trip is *1 mode*, not 3), walking
and empty placeholder sections must be excluded from the mode count, the non-standard
`duration` string (`"00d01:55:00"`) must never be naively parsed, and a naive
lexicographic sort produces "degenerate" single-mode-but-absurdly-slow picks. The
mitigation is a data-driven category→mode table plus a **blended score with a duration
guardrail**, all pure and heavily unit-tested against captured API fixtures.

## Key Findings

### Recommended Stack

Build a plain **Vite + React 19 + TypeScript** SPA (project constraint, fully supported).
**TanStack Query** is the keystone — given the tight rate cap, its dedup + `staleTime`
caching is what keeps the app under quota while handling loading/error/empty declaratively.
Form handling is React Hook Form + Zod (one schema → runtime validation + inferred types;
also used to defensively parse nullable API responses). Styling is Tailwind v4 (Vite
plugin, CSS-first config — do **not** follow v3 PostCSS tutorials). Testing is the Vite
trio: Vitest + React Testing Library + MSW with fixtures captured from the real API
(never hit the live API in CI). Deploy static output to Netlify/Vercel (GitHub Pages
works but needs base-path + SPA-404 care). All versions were verified live against npm.

**Core technologies:**
- **Vite 8 + React 19 + TypeScript 6 (`strict`)**: modern typed SPA — project constraint, canonical `create-vite react-ts`.
- **TanStack Query 5**: server-state fetch/cache/dedup/retry/cancellation — the single most important lib given the ~1000/day rate cap.
- **React Hook Form 7 + Zod 4 (+ resolvers)**: form state/validation and typed, runtime-safe API parsing from one schema source.
- **use-debounce 10 + date-fns 4**: throttle autocomplete keystrokes; format/compute times and durations.
- **Tailwind CSS v4**: fast utility-first styling for a small responsive UI.
- **Vitest 4 + RTL + MSW 2**: unit/component tests and network-layer mocking with real-API fixtures.

**Explicitly avoid:** any SSR framework (Next/Remix), Redux/Zustand, Axios, Moment.js, a
CORS proxy/serverless function, custom request headers on the GETs (triggers a preflight
the server rejects with 405), and openapi-typescript codegen (no official API schema exists).

### Expected Features

Users benchmark SwissRoute against SBB Mobile, search.ch, Google Maps transit, and
Citymapper. The core value (fewest-distinct-modes ranking) is a **client-side re-ranking
layer** on top of standard connection results — everything else is table stakes users
will penalize us for missing. The single feature to nail is making the opinionated
ranking legible (Citymapper-style labeling).

**Must have (table stakes):**
- From/To inputs with **station autocomplete** (debounced, keyboard nav, umlaut + ASCII tolerant) — unusable without it in CH.
- From/To **swap**, **date + time** picker (native inputs fine), **Leave-at / Arrive-by** toggle (`isArrivalTime=0/1`).
- **Ranked results list** with per-connection summary (dep/arr, duration, # changes, **mode icons**, distinct-mode count).
- **Expandable legs** (sections): per-leg line/mode, stops, times, **walking segments**, **platform/Gleis** when present.
- Robust **loading / empty / no-results / error** states and **input validation** (both fields, from ≠ to); responsive layout.

**Should have (competitive differentiators):**
- **Fewest-distinct-modes ranking** with duration tiebreaker — THE product thesis.
- **"Simplest" recommended badge** on rank-1 + distinct-mode set as a first-class summary stat — makes the ranking trustworthy.
- **Duration delta vs fastest** ("+6 min vs fastest") and **explain-the-ranking** micro-copy — honesty/trust.

**Defer (v1.x / v2+):**
- Earlier/Later timetable paging, URL-shareable deep links, recent searches (localStorage).
- Map view, multi-language UI (DE/FR/IT/EN), realtime/occupancy/disruptions (out of scope), full WCAG audit.
- **Anti-features to reject:** user-facing ranking slider (contradicts "app decides"), accounts/auth, ticketing/fares, auto-refresh polling (rate-limit risk).

### Architecture Approach

The entire product is a static client-only SPA; the interesting architecture is *internal
layering*, not distributed services. Enforce a strict seam: `api/` is the **only** place
`fetch` and raw DTOs live; `lib/scoring/` + `lib/time/` are **pure, React-free, framework-free**
domain logic (the heart of the product); data-fetching hooks (TanStack Query) bridge React
to the API client; and two feature folders (`search/`, `results/`) colocate UI + hooks +
local form state. Server-state lives in TanStack Query, form-state in a `useReducer` — no
global store. The guiding pattern is **pure domain core, imperative shell**, so the ranking
formula is tested with plain function calls (no rendering, no fetch mocking).

**Major components:**
1. **API client (`src/api/`)** — build URLs, `fetch`, `encodeURIComponent` params, parse JSON to typed DTOs, throw typed `ApiError`; the single network seam.
2. **Domain/scoring (`src/lib/scoring/`, `src/lib/time/`)** — category→mode normalization, distinct-mode extraction, duration parsing, and the blended `rankConnections()` scoring. Pure, 100% unit-testable.
3. **Data-fetching hooks (`useStationAutocomplete`, `useConnections`)** — TanStack Query wrappers handling caching, debounce, cancellation, loading/error state.
4. **Search + Results features** — form (autocomplete, date/time, toggle, swap) and ranked list (cards, expandable legs, mode icons, empty/error/loading UI).

### Critical Pitfalls

1. **Non-standard `duration` string (`"00d01:55:00"`)** — never `Number()`/`parseInt`/`new Date()` it. Compute duration from numeric epoch fields (`arrivalTimestamp - departureTimestamp`); keep it a number internally, format only for display. *(API-client/data-model phase.)*
2. **Under-specified mode classification** — per-leg `category` is fine-grained HAFAS (`IC/IR/S/B/T/BAT…`) and `categoryCode` is often blank. Build a data-driven **category→mode table** and rank on the normalized coarse mode; default unknown codes to their own mode + a warning. *(Ranking phase.)*
3. **Walking / empty placeholder sections corrupt the count** — walk is *not* a transport type for scoring (but still shown in leg detail); filter sections with null `journey` AND null/0 `walk.duration` before counting modes/legs. *(Ranking phase.)*
4. **Degenerate ranking** — pure lexicographic modes-then-duration surfaces a 1-mode/5-hour route over a 2-mode/1h10 route. Use a **blended score with a duration guardrail** (`modeCount * W + minutes`, with a named tunable `W`, or a hard %/minute cap). *(Ranking phase — highest risk.)*
5. **Station name strings vs stable IDs** — many stops share names/prefixes; send the selected suggestion's stable `id`, never half-typed free text. Plus: handle **empty-but-200** results and **null-resolution** as distinct non-error states; guard all array access. *(Search + error/empty-state phases.)*
6. **Cross-cutting:** debounce + cancel autocomplete (race conditions / stale dropdowns), timezone/DST handling pinned to Europe/Zurich (offset comes as `+0200` with no colon), `encodeURIComponent` all params, and treat the ~1000/day quota as a precious shared resource (no rate-limit headers to warn you). *(Multiple phases.)*

## Implications for Roadmap

Based on research, the natural build order follows the architectural seam and the
dependency chain (typed API edge → pure scoring core → search UI → results UI →
resilience polish). The pure scoring core is the product's differentiator *and* highest
risk, so it should be built early and test-first, decoupled from any UI.

### Phase 1: Project Scaffold + Typed API Client
**Rationale:** Everything depends on a working network seam and typed models; the API's
quirks (duration format, nullable fields, epoch timestamps, CORS/no-headers) must be
pinned down first. Establishes the `api/` boundary and Zod-parsed DTOs.
**Delivers:** Vite+React+TS project, Tailwind v4, `api/client.ts` with `ApiError` +
`encodeURIComponent`, `locations()` and `connections()` functions, Zod DTO schemas, and
duration/timestamp parsing in `lib/time/`. MSW fixtures captured from the real API.
**Addresses:** "fetch connections from official API" requirement; foundation for all others.
**Avoids:** Pitfall 1 (duration parsing), timezone/DST (Pitfall 4), unencoded params, treating fields as always-populated.

### Phase 2: Ranking / Scoring Core (pure domain)
**Rationale:** The product thesis and the highest-risk work; build it pure, test-first,
before any UI so the formula can be validated against fixtures in isolation.
**Delivers:** `lib/scoring/modes.ts` (data-driven category→mode table + `extractModes`),
`lib/scoring/rank.ts` (blended score with duration guardrail + `rankConnections`), full
unit tests including all-rail, walk-only-connector, and degenerate-slow cases.
**Uses:** date-fns for duration math; pure TS (no React, no fetch).
**Implements:** Domain/scoring component. **Avoids:** Pitfalls 2, 3, 5-degenerate.

### Phase 3: Search UI + Autocomplete
**Rationale:** With API + scoring ready, build the input surface. Autocomplete is the
biggest UX + rate-limit + race-condition risk in the UI layer.
**Delivers:** SearchForm, StationInput (debounced autocomplete, keyboard/ARIA combobox,
selects stable station id), DateTimePicker (default now), Leave/Arrive toggle, swap
button, `useStationAutocomplete` (TanStack Query), form `useReducer` state, input validation.
**Addresses:** autocomplete, date/time, leave/arrive, swap, validation requirements.
**Avoids:** Pitfall 6 (debounce/cancel/stale), Pitfall 7 (send id not free text), quota burn.

### Phase 4: Results UI (ranked list + expandable legs)
**Rationale:** Renders the ranked output; makes the opinionated ranking legible.
**Delivers:** `useConnections` (fetch + memoized rank), ResultsList, ConnectionCard
(summary + "Simplest" badge + distinct-mode icon group), LegList (per-leg detail,
walking segments, platform when present), ModeIcon mapping, responsive layout.
**Addresses:** ranked list, per-connection summary, expandable legs, mode icons, badge, platform.
**Avoids:** re-ranking-on-render jank (memoize), counting transfers instead of distinct types.

### Phase 5: Resilience + State Handling + Ship
**Rationale:** API reliability is a named constraint; the three result states must be
handled explicitly. Final polish and static deploy.
**Delivers:** loading/skeleton, empty vs no-connection vs unresolved-input states, error
handling (network vs 4xx/5xx/429 with backoff + retry affordance), ranking explanation
micro-copy, static build + Netlify/Vercel deploy.
**Addresses:** "handle no-results, invalid input, and API errors gracefully" requirement.
**Avoids:** Pitfall 8 (empty ≠ error, 200-with-null), 429/quota mishandling.

### Phase Ordering Rationale

- **Dependency-driven:** typed API edge → pure scoring → search inputs → results render → resilience. Scoring depends only on typed DTOs, so it precedes all UI.
- **Architecture-aligned:** phases map cleanly onto the layered seam (`api/` → `lib/` → `features/search` → `features/results` → cross-cutting states).
- **Risk-first:** the ranking core (differentiator + highest risk) is built and tested in isolation early, before UI complexity can obscure algorithm bugs.
- **Pitfall-aware:** the API quirks that poison ranking (duration, mode normalization, walk sections) are addressed in Phases 1–2 before they can cascade.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 2 (Ranking core):** the blended-score weight/guardrail is a product-defining decision with no external "right answer"; needs `--research-phase` to fix the `W` constant, guardrail rule, and full category→mode table against live fixtures. Highest-risk phase.
- **Phase 1 (API client):** verify exact live field names/nullability (`categoryCode` blank, `products` unreliable, offset `+0200` format) against fresh captures before locking Zod schemas.

Phases with standard patterns (skip research-phase):
- **Phase 3 (Search/autocomplete):** well-documented combobox/debounce/TanStack Query patterns; pitfalls already enumerated.
- **Phase 4 (Results UI):** standard list/card/disclosure rendering.
- **Phase 5 (Resilience/ship):** conventional loading/error/empty + static deploy patterns.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Versions verified live against npm; CORS + no-preflight verified live against the API. |
| Features | HIGH | Grounded in canonical Swiss/global reference products; MEDIUM only on exact API field availability. |
| Architecture | HIGH | API response shapes verified live; frontend layering patterns are well-established. |
| Pitfalls | HIGH | Core API behaviour verified live 2026-07-07; rate-limit numbers are MEDIUM (documented, not stress-tested). |

**Overall confidence:** HIGH

### Gaps to Address

- **Rate limit exact figure (MEDIUM):** ~1000 req/day/IP is documented, not machine-verified, and no rate-limit headers are returned. Design to the ceiling; add 429/backoff handling regardless (Phase 5).
- **Ranking weight/guardrail (design decision):** the blend that avoids degenerate picks has no external answer. Resolve in Phase 2 planning; keep `W` a single named tunable constant; validate with QA against real journeys.
- **Exact API field names/nullability (MEDIUM):** confirm `category` codes, blank `categoryCode`, `products` unreliability, `walk.duration` empties, and the `+0200` offset against fresh live captures before finalizing Zod schemas (Phase 1).
- **Autocomplete no-selection path:** decide behaviour when a user searches without picking a suggestion (resolve via `/v1/locations` first, or use top match with a visible "using: <station>" label) — Phase 3.

## Sources

### Primary (HIGH confidence)
- Live `npm view <pkg> version` (2026-07-07) — all recommended versions.
- Live `curl -D -` against `transport.opendata.ch/v1/connections` and `/v1/locations` (2026-07-07) — confirmed open CORS, `OPTIONS`→405, epoch timestamps, empty/null-resolution 200 responses, HAFAS category samples, `+0200` offset, walk sections.
- Reference products: SBB Mobile / SBB.ch, search.ch Fahrplan, Google Maps transit, Citymapper (UX table stakes + opinionated-ranking model).
- Ecosystem conventions: Vite react-ts template, TanStack Query as server-state default, Vitest+RTL+MSW testing trio.

### Secondary (MEDIUM confidence)
- transport.opendata.ch documented rate limit (~1000 req/day/IP) — from API docs, not stress-tested.
- transport.opendata.ch API docs for `sections[]`, `transfers`, `platform`, `category`, `isArrivalTime` — confirm exact field names/nullability during build.

### Tertiary (LOW confidence)
- None.

---
*Research completed: 2026-07-07*
*Ready for roadmap: yes*
