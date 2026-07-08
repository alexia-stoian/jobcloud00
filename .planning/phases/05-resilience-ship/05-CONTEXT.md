# Phase 5: Resilience + Ship - Context

**Gathered:** 2026-07-08
**Status:** Ready for planning
**Mode:** mvp (vertical slices)

<domain>
## Phase Boundary

This is the **final phase** of v1.0. It takes the working master-detail results experience
(Phases 2–4) plus the two optional panels (Phase 6 Trip Map, Phase 7 Trip Weather, both now
merged to `main`) and makes the app **degrade gracefully across every non-happy path**, then
**ships it as static assets at a public URL**.

Phase 4 deliberately left only *minimal* resilience floors in `ResultsRegion.tsx`:
- Loading: a plain "Loading connections…" line
- Error: "Couldn't load connections. Try again." (text only — no actual retry control)
- Empty: "No connections found"

Phase 5 turns those floors into a **polished, distinct, testable** set of states and adds a
real deploy.

**In scope:**
- A distinct **loading/skeleton** state during a search (better than a bare text line).
- Clearly **distinct states**: loading vs empty (no connections, incl. 200-with-null resolved
  input) vs unresolved-input vs error — each visually and semantically separate (RESIL-01).
- **Error handling** for the core transport API: network failures, 4xx, 5xx, and 429/quota,
  each showing a friendly message plus a **working retry affordance** (button that refetches).
- **Secondary-panel resilience** (Phase 6 map + Phase 7 weather): confirm/harden that each has
  a loading state, an error state with retry, and a no-data fallback, and that a failure in
  either **never breaks the core results view** (graceful degradation / isolation).
- **Static build + deploy**: produce optimized static output and deploy to a public URL;
  verify the external origins used at runtime (OpenStreetMap tiles for the map, Open-Meteo API
  for weather, transport.opendata.ch for connections) all work from the deployed origin.
- Optional ranking **micro-copy** clarifying why a trip is "recommended" (fewest modes vs
  fastest) if it can be done cheaply — nice-to-have, not a gate.

**Out of scope (v2 / not this phase):**
- Any change to the scoring formula or taxonomy (locked in Phase 2).
- New features beyond map/weather (favorites, recent searches, honesty delta — v2).
- A backend, auth, analytics, or a custom domain (a platform-provided URL is sufficient).
- Server-side rendering — the app is and stays a client-only SPA.

</domain>

<decisions>
## Implementation Decisions

### State model (RESIL-01)
- **D-01:** The core results region must render exactly one of these mutually-exclusive states:
  `idle` (no search yet → render nothing), `loading` (search in flight → skeleton),
  `error` (query failed → friendly message + Retry button), `empty` (query succeeded but zero
  connections, including a 200 whose from/to could not be resolved → distinct "no connections"
  message), `ready` (has results → master-detail). Empty MUST be visually and textually
  distinct from error.
- **D-02:** The loading state is a **skeleton** that mimics the results-list shape (a few
  placeholder cards), not a bare spinner/line, so the ±12h fetch is clearly "working".
- **D-03:** The **Retry** affordance is a real button that calls the query's `refetch()` (or
  re-runs the search), wired to the existing `useConnections`/`useConnectionWindow` layer.

### Error classification
- **D-04:** Distinguish error *causes* only as far as it changes the user message: a generic
  friendly message is acceptable, but a **429/quota** case should hint "too many requests, try
  again shortly" if detectable. Do not leak raw error objects or status codes to the user.
- **D-05:** Retry/backoff: rely on TanStack Query's built-in retry with sensible bounds
  (avoid hammering the ~1000 req/day quota). Keep the existing aggressive caching from Phase 4.

### Secondary panels (map + weather) — graceful degradation
- **D-06:** Phase 6 `TripMapSection` and Phase 7 `TripWeatherSection` are already self-contained
  with their own toggles and (weather) loading/error states. Phase 5 **audits and hardens**
  these rather than rebuilding them: ensure the map handles tile-load failure without crashing,
  weather shows loading + a retry on failure + a no-data fallback, and neither can throw an
  error that unmounts the results view (isolate via defensive rendering / error boundary if
  warranted). **Do not** move these features off their deletable pattern — the single marked
  wire-in in `DetailPanel.tsx` stays the only touch-point on core code.
- **D-07:** Isolation is the hard requirement: a broken map or weather call must degrade to an
  inline "not available" message, never a white screen or a broken results list.

### Ship / deploy
- **D-08:** Deploy the Vite static build to a zero-config static host (Netlify or Vercel or
  GitHub Pages — the agent's discretion, prefer the simplest that yields a public URL). SPA
  fallback (all routes → index.html) must be configured. Leaflet CSS and OSM tiles must load
  from the deployed origin.
- **D-09:** Before deploy, verify `npm run build` output is optimized. The Leaflet dependency
  grew the bundle (~315KB → ~475KB). Consider **code-splitting/lazy-loading** the map (and
  optionally weather) so the initial bundle is not penalized by an optional feature — only if
  it's low-risk; otherwise document the bundle size and ship. Do not break the deletable pattern.
- **D-10:** All external calls are client-side to public APIs with no key: transport.opendata.ch,
  OpenStreetMap tiles, Open-Meteo. Confirm none require a proxy/CORS workaround from the
  deployed origin; if one does, prefer a documented client-side fallback over adding a backend.

### the agent's Discretion
- Exact skeleton component shape and Tailwind styling (follow the established Swiss/SBB visual
  direction: white surface, Swiss-red `#EB0000` accents).
- Whether to introduce a small React error boundary for the secondary panels or rely on
  defensive conditional rendering.
- Choice of static host and whether to lazy-load Leaflet.
- Exact ranking micro-copy wording (or dropping it if it can't be done cleanly).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### This phase
- `.planning/ROADMAP.md` §"Phase 5: Resilience + Ship" — goal, RESIL-01, 5 success criteria,
  4 plan stubs (05-01..05-04).
- `.planning/REQUIREMENTS.md` — RESIL-01 (and RESIL-02 caching already satisfied in Phase 4).

### Current resilience floors to upgrade
- `app/src/features/results/ResultsRegion.tsx` — holds the current minimal loading/error/empty
  branches (lines ~53–78). **Primary edit target** for the polished state model + retry.
- `app/src/features/results/useConnections.ts` + `useConnectionWindow.ts` — expose
  `isPending`/`isError`; Phase 5 needs a `refetch`/retry path surfaced here.
- `app/src/features/results/fetchConnectionWindow.ts` — the batched ±12h fetch; error surface.

### Secondary panels to audit/harden
- `app/src/features/map/TripMapSection.tsx` + `TripMap.tsx` — Leaflet tiles (OSM). Tile-load
  failure handling + isolation.
- `app/src/features/weather/TripWeatherSection.tsx` + `useTripWeather.ts` + `fetchWeather.ts` —
  Open-Meteo; already has loading/error branches — verify retry + no-data fallback.
- `app/src/features/results/DetailPanel.tsx` — the single marked wire-in for both panels; keep
  the deletable pattern intact.

### Build / config
- `app/vite.config.ts`, `app/package.json` (build script), `app/index.html`.
- Leaflet CSS import location (must survive the production build).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- The state branches already exist in `ResultsRegion` — Phase 5 refines them, it does not start
  from zero.
- TanStack Query provides `isPending`, `isError`, `error`, `refetch`, and built-in retry —
  the retry affordance and error classification build directly on this.
- Weather panel already models loading/error; map panel renders OSM tiles.

### Established Patterns
- Pure `lib/` cores; feature folders under `src/features/`; Vitest 4 + RTL with real timers and
  `findBy*`; MSW for network mocking (`server.use(http.get(...))`, `onUnhandledRequest:'error'`).
- Strict TS: `exactOptionalPropertyTypes: true` (`signal ? { signal } : {}`),
  `noUncheckedIndexedAccess` (guard indexing). Unused imports = lint error. JSX needs `.tsx`.
- Components using `useQuery` need a `QueryClientProvider` wrapper in tests.
- Tailwind v4; Swiss/SBB visual direction (white surface, `#EB0000` accents).
- Deletable-feature pattern: map + weather each live in their own `features/<name>/` folder with
  a single marked mount in `DetailPanel.tsx`. **Must be preserved.**

### Integration Points
- Input: `SearchBar` submittedParams → `ResultsRegion params`.
- Engine: `useConnections` (ranked ±12h window) with pending/error/refetch.
- Output: polished state model + master-detail; deployed static site.

</code_context>

<specifics>
## Specific Ideas

- SBB-style skeleton: a few grey placeholder cards in the list column while the ±12h window loads.
- Retry button lives inside the error state, styled as a secondary Swiss-red action.
- Map/weather failures must feel "local" (inline notice inside their own panel), never global.
- Ship to a free static host that gives an instantly-shareable public URL.

</specifics>

<deferred>
## Deferred Ideas

- Custom domain, analytics, error monitoring (Sentry) — v2.
- Offline/PWA support and tile caching — v2.
- INSIGHT-01 fastest-vs-recommended "+N min" honesty delta — v2 (micro-copy is a light nod only).

</deferred>

---

*Phase: 5 - Resilience + Ship*
*Context gathered: 2026-07-08*
