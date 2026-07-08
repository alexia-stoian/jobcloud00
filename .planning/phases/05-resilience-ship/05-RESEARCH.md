# Phase 5: Resilience + Ship - Research

**Researched:** 2026-07-08
**Domain:** Client-side resilience (loading/empty/error state modeling, retry/backoff), React error isolation, Vite SPA static deploy, bundle code-splitting, MSW+RTL testing
**Confidence:** HIGH (stack is pinned in `package.json` and read directly; patterns verified against the actual repo code; deploy specifics CITED from official docs / training and flagged where production behavior is inferred)

## Summary

Phase 5 is almost entirely a **refinement + wiring** phase on top of code that already exists — not greenfield. The state branches (`isPending`/`isError`/empty) already live in `ResultsRegion.tsx`; the API layer already normalizes every failure into a single typed `ApiError` (`kind: 'network' | 'http' | 'parse'`, optional `status`) in `app/src/api/client.ts`. That `ApiError` is the linchpin for everything in this phase: it is what makes 429-vs-network-vs-5xx classification possible **without leaking internals**, because the friendly-copy mapping is a pure function of `error.kind` + `error.status`.

The two things the query layer does **not** currently surface are `refetch` and `error` — `useConnectionWindow` → `useConnections` only re-export `isPending`/`isError`. The single highest-leverage change in the phase is to widen that pass-through so `ResultsRegion` can render a real Retry button (`D-03`) and classify the error (`D-04`). No new runtime dependencies are needed: the skeleton is Tailwind v4's built-in `animate-pulse`, the error boundary is a ~25-line React class component, and lazy-loading Leaflet is `React.lazy` + `Suspense` around the existing `TripMap`. The only external tool is a deploy CLI (or a git-connected host), which is not a project dependency.

**Primary recommendation:** Widen the query hooks to expose `{ error, refetch, isFetching }`; drive `ResultsRegion` off a single derived `status` discriminant (`idle|loading|error|empty|ready`); add a pure `connectionErrorCopy(error)` mapper keyed on `ApiError`; set a **quota-safe** `retry` policy (0 retries on 4xx/429, 1 on network/5xx) because one window fetch already fans out to up to 24 API calls; isolate the map+weather panels with a small class `ErrorBoundary` and lazy-load `TripMap`; deploy to **Netlify** (served at domain root → no Vite `base` change → SPA fallback via a one-line `_redirects`).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Loading / skeleton UI | Browser / Client (React render) | — | Pure presentational state of the SPA; no server exists |
| State discrimination (idle/loading/error/empty/ready) | Browser / Client (`ResultsRegion`) | Query layer (TanStack) | Derived from TanStack Query flags + ranked result length |
| Retry affordance | Browser / Client (button) | Query layer (`refetch`) | UI triggers `refetch()`; TanStack owns the actual re-run |
| Error classification → friendly copy | API layer (`ApiError`) | Browser / Client (copy mapper) | `client.ts` already tags `kind`/`status`; UI maps to text |
| Retry/backoff policy | Query layer (TanStack `retry`) | — | Belongs in `useConnectionWindow`, not the component |
| Panel failure isolation | Browser / Client (ErrorBoundary + defensive render) | — | Render-time isolation is a React concern |
| Static hosting / SPA fallback | CDN / Static host | Build (Vite) | Host serves `dist/`; Vite produces it |
| Bundle splitting (lazy Leaflet) | Build (Vite/Rollup) | Browser (dynamic import) | Rollup emits the chunk; browser fetches on demand |
| External data (transport/OSM/Open-Meteo) | API / third-party | Browser (fetch/img) | All client-side calls to public keyless APIs |

## Standard Stack

No new runtime dependencies. Everything below is already pinned in `app/package.json` (read directly).

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@tanstack/react-query` | 5.101.2 | Query state, `isPending`/`isFetching`/`isError`/`error`/`refetch`, retry+backoff | Already the query layer; owns retry so components stay dumb `[VERIFIED: package.json + npm registry]` |
| `react` / `react-dom` | 19.2.7 | UI, `React.lazy`/`Suspense`, class error boundary | Error boundaries are still class-only in React 19 `[VERIFIED: package.json]` |
| `vite` | 8.1.3 | `vite build` → static `dist/`, code-splitting via dynamic import | Already the bundler `[VERIFIED: package.json]` |
| `tailwindcss` + `@tailwindcss/vite` | 4.3.2 | `animate-pulse` skeleton utility (no new dep) | Built-in animation utility `[VERIFIED: package.json]` |
| `zod` | ^4.4.3 | Response validation → `ApiError('parse')` | Already wraps parse failures into the typed error `[VERIFIED: package.json]` |

### Supporting (test + optional deploy)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `vitest` | 4.1.10 | Test runner | All state/retry/boundary tests `[VERIFIED: package.json]` |
| `@testing-library/react` | 16.3.2 | RTL render/`findBy*` | Component tests `[VERIFIED: package.json]` |
| `@testing-library/user-event` | 14.6.1 | Click the Retry button | Retry-flow tests `[VERIFIED: package.json]` |
| `msw` | 2.14.6 | Mock network (error/429/empty-200) | All resilience tests `[VERIFIED: package.json]` |
| `netlify-cli` | 26.2.0 | Optional `netlify deploy` from terminal | Only if not using git-connected deploy `[VERIFIED: npm registry]` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hand-written class ErrorBoundary | `react-error-boundary` | Adds a dep for ~25 lines; violates the no-new-dep preference. Skip. |
| Netlify | Vercel | Vercel also root-serves + auto SPA fallback; equally valid. Pick one. |
| Netlify | GitHub Pages | GH Pages serves under `/<repo>/` → requires Vite `base` change + 404.html SPA hack. More friction. |
| `animate-pulse` skeleton | `react-loading-skeleton` | New dep for something Tailwind already ships. Skip. |

**Installation:** none required for runtime. Optional deploy CLI (only if not using drag-drop / git-connected deploy):
```bash
npm install -g netlify-cli   # optional; git-connected deploy needs no install
```

**Version verification (run 2026-07-08):**
```
npm view @tanstack/react-query version  => 5.101.2   (matches pinned; current latest)
npm view netlify-cli version            => 26.2.0
npm view vercel version                 => 54.21.1
npm view gh-pages version               => 6.3.0
```

## Package Legitimacy Audit

Phase adds **no runtime packages**. Only an optional, first-party deploy CLI (not committed as a project dependency).

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| `netlify-cli` | npm | mature (yrs) | very high | github.com/netlify/cli | OK | Optional, official Netlify tool |
| `vercel` | npm | mature (yrs) | very high | github.com/vercel/vercel | OK | Optional alternative |
| `gh-pages` | npm | mature (yrs) | high | github.com/tschaub/gh-pages | OK | Only if GH Pages chosen |

**Packages removed due to [SLOP] verdict:** none.
**Packages flagged as suspicious [SUS]:** none.

> If the planner uses a git-connected Netlify/Vercel deploy (recommended), **no package install occurs at all** — the host builds from the repo. The CLI is only for terminal-driven deploys.

## Architecture Patterns

### System Architecture Diagram

```
 SearchBar (submittedParams)
        │  ConnectionParams | null
        ▼
 ResultsRegion  ── derives ─►  status = idle | loading | error | empty | ready
        │                              │        │       │        │       │
        │ useConnections               │        │       │        │       └─► master-detail (ResultsList + DetailPanel)
        ▼                              │        │       │        └─► "No connections found" (incl. 200-null-resolution)
 useConnectionWindow (useQuery) ◄──────┘        │       └─► friendly copy + [Retry] ──► refetch()
        │  { data, isPending, isFetching,        │       (copy chosen by connectionErrorCopy(ApiError))
        │    isError, error, refetch, retry }    └─► ResultsListSkeleton (animate-pulse cards)
        ▼
 fetchConnectionWindow  ── fans out up to 24 calls (±12h bidirectional cursor) ──► connections() ──► request()
        ▼                                                                                            │
 api/client.ts request()  ── fetch ──► transport.opendata.ch/v1/connections                         │
        │  maps every failure ──► ApiError{ kind:'network'|'http'|'parse', status? } ◄───────────────┘

 DetailPanel (single deletable wire-in)
   ├─ <ErrorBoundary><Suspense fallback=…><LazyTripMap/></Suspense></ErrorBoundary>   (OSM tiles, isolated)
   └─ <ErrorBoundary><TripWeatherSection/></ErrorBoundary>                            (Open-Meteo, isolated)
```

The reader traces the primary case top-to-bottom: params → query → `status` → one rendered branch. Failures never propagate past the `ErrorBoundary` wrappers in `DetailPanel`.

### Recommended Project Structure
```
app/src/
├── features/results/
│   ├── ResultsRegion.tsx         # edit: single `status` discriminant + Retry wiring
│   ├── ResultsListSkeleton.tsx   # NEW: animate-pulse placeholder cards (D-02)
│   ├── useConnections.ts         # edit: pass through error, refetch, isFetching
│   ├── useConnectionWindow.ts    # edit: quota-safe retry policy (D-05)
│   └── connectionErrorCopy.ts    # NEW: pure ApiError → friendly text (D-04)
├── ui/
│   └── ErrorBoundary.tsx         # NEW: shared class boundary (used by panels)
├── features/map/
│   ├── TripMapSection.tsx        # edit: React.lazy(TripMap) + Suspense + boundary
│   └── TripMap.tsx               # unchanged (already has no-geometry fallback)
└── features/weather/
    └── TripWeatherSection.tsx    # audit: already has loading/error/no-data; add Retry
```

### Pattern 1: Single `status` discriminant (D-01)
**What:** Collapse the flag soup into one exhaustive value so the five states are provably mutually exclusive.
**When to use:** The `ResultsRegion` render body.
**Example:**
```tsx
// Derived in ResultsRegion — order matters; idle first (guards enabled:false pending)
type ResultsStatus = 'idle' | 'loading' | 'error' | 'empty' | 'ready'

function deriveStatus(
  params: ConnectionParams | null,
  isPending: boolean,
  isError: boolean,
  count: number,
): ResultsStatus {
  if (params === null) return 'idle'   // MUST be first: enabled:false ⇒ isPending true
  if (isError) return 'error'
  if (isPending) return 'loading'
  return count === 0 ? 'empty' : 'ready'
}
```
> **Why `idle` first:** with `enabled: params !== null`, TanStack v5 reports `isPending === true` while `fetchStatus === 'idle'` (nothing is actually loading). The current code already guards this with `if (params === null) return null` — preserve that ordering. `[VERIFIED: repo code + TanStack v5 behavior]`

### Pattern 2: `isPending` vs `isFetching` (D-02/D-03)
**What:** `isPending` = no data cached yet (first search → **show skeleton**). `isFetching` = *any* request in flight incl. a background `refetch` (→ show a subtle "retrying…" or disable the Retry button, but keep old results). `[CITED: tanstack.com/query/v5 — query status vs fetchStatus]`
**When to use:** Skeleton keys off `isPending`; the Retry button's busy/disabled state keys off `isFetching`.
```tsx
<button onClick={() => refetch()} disabled={isFetching} aria-busy={isFetching}>
  {isFetching ? 'Retrying…' : 'Try again'}
</button>
```

### Pattern 3: Pure error→copy mapper (D-04, no leak)
**What:** Map the typed `ApiError` to friendly text; never render `error.message`/status.
```ts
// features/results/connectionErrorCopy.ts
import { ApiError } from '../../api/client.ts'

export function connectionErrorCopy(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.kind === 'http' && error.status === 429) {
      return 'Too many requests right now — please try again in a moment.'
    }
    if (error.kind === 'network') {
      return "We couldn't reach the timetable service. Check your connection and try again."
    }
  }
  return "Couldn't load connections. Please try again."   // generic; also covers 4xx/5xx/parse
}
```
> `fetchConnectionWindow` throws the *first* `ApiError` from its call loop, so `query.error` is a genuine `ApiError` instance — `instanceof` works. `[VERIFIED: repo code — client.ts throws ApiError; fetchConnectionWindow awaits connections() which awaits request()]`

### Pattern 4: Quota-safe retry policy (D-05)
**What:** One window fetch already fans out to **up to 24** API calls (`MAX_CALLS_PER_DIRECTION = 12` × 2 directions). A blind `retry: 3` (TanStack's default) could multiply that toward ~96 calls against a **~1000 req/day** budget. Bound it hard.
```ts
// useConnectionWindow.ts
import { ApiError } from '../../api/client.ts'

useQuery({
  queryKey: [...],
  queryFn: () => fetchConnectionWindow(params as ConnectionParams),
  enabled: params !== null,
  retry: (failureCount, error) => {
    if (error instanceof ApiError && error.kind === 'http') {
      const s = error.status ?? 0
      if (s >= 400 && s < 500) return false      // never retry 4xx incl. 429 → respect quota
    }
    return failureCount < 1                        // at most ONE auto-retry for network/5xx
  },
  // default exponential backoff (min(1000·2^n, 30000)) is fine at 1 retry
})
```
> The **user-initiated** Retry button (`refetch()`) is the primary recovery path — it is deliberate, one fetch, and respects the quota. Auto-retry stays minimal. `[VERIFIED: repo constants + TanStack v5 retry default = 3, backoff = min(1000·2^attempt, 30000)]` (defaults CITED from official docs).

### Pattern 5: Panel isolation — class ErrorBoundary (D-06/D-07)
**What:** A minimal React class boundary. React 19 has **no** hook-based boundary; class is required. `[CITED: react.dev — Error Boundaries; still class-only in React 19]`
```tsx
// ui/ErrorBoundary.tsx
import { Component, type ReactNode } from 'react'

interface Props { children: ReactNode; fallback: ReactNode }
interface State { hasError: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }
  static getDerivedStateFromError(): State { return { hasError: true } }
  render() { return this.state.hasError ? this.props.fallback : this.props.children }
}
```
**Isolation nuance (critical):** Error boundaries catch **render/lifecycle** throws only — NOT async errors, event handlers, or network failures. `[CITED: react.dev]`
- **Weather** failures are already caught by `useTripWeather().isError` (network is async) → the boundary is defense-in-depth, not the primary guard.
- **Map** tile-load failures do **not** throw — Leaflet just shows grey/broken tiles; that is acceptable graceful degradation. The boundary protects against `react-leaflet`/`leaflet` *render/init* throwing (e.g. a bad `LatLngBounds`). Optionally add a `tileerror` handler for a "map tiles unavailable" hint.

### Pattern 6: Lazy-load Leaflet (D-09)
**What:** `TripMap` (which imports `leaflet` + `react-leaflet` + `leaflet/dist/leaflet.css`) is only rendered when the user clicks "Show on map". Wrap it in `React.lazy` so Rollup emits a **separate chunk** fetched on demand — the initial bundle stops paying the ~150–160 KB Leaflet cost.
```tsx
// TripMapSection.tsx
import { lazy, Suspense, useState } from 'react'
import { ErrorBoundary } from '../../ui/ErrorBoundary.tsx'
const TripMap = lazy(() => import('./TripMap.tsx').then(m => ({ default: m.TripMap })))

// inside render, when open:
<ErrorBoundary fallback={<p className="text-[14px] text-slate-500">Map isn't available right now.</p>}>
  <Suspense fallback={<div className="h-[360px] animate-pulse rounded-lg bg-slate-100" />}>
    <TripMap connection={connection} />
  </Suspense>
</ErrorBoundary>
```
> Keeps the **single deletable wire-in** intact: the only import site is still `TripMapSection`, still deleted with `features/map/`. The dynamic import moves Leaflet + its CSS entirely into the lazy chunk. `[VERIFIED: repo — leaflet CSS imported inside TripMap.tsx line 4]`

### Anti-Patterns to Avoid
- **`setState` in an effect to derive selection** — the repo already uses a render-phase state sync; keep it. Don't regress into effects.
- **Rendering `error.message`/`error.status`** — leaks internals (violates D-04). Always go through `connectionErrorCopy`.
- **Retrying 4xx/429** — burns the daily quota for a request that won't succeed.
- **Wrapping the whole app in one error boundary** — a map throw would then blank the results list (violates D-07). Wrap each panel individually.
- **Changing Vite `base` for Netlify/Vercel** — they serve at root; a `base` change would break asset URLs. Only GH Pages needs it.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Retry + exponential backoff | Custom setTimeout loop | TanStack `retry` + `retryDelay` (bounded) | Battle-tested; already the query layer |
| Loading skeleton animation | Custom keyframes CSS | Tailwind `animate-pulse` | Ships with Tailwind v4; zero code |
| SPA history fallback | Custom 404 handler | Host redirect (`_redirects` / framework default) | One line; host-native |
| Retry state (busy/disabled) | Manual boolean flags | `isFetching` from the same query | Single source of truth |
| Error typing/classification | Re-parse fetch responses in UI | Existing `ApiError.kind`/`status` | Already normalized in `client.ts` |

**Key insight:** This phase's resilience is 80% *plumbing existing signals to the UI* (`error`, `refetch`, `isFetching`, `ApiError.status`) and 20% new presentational code (skeleton, boundary, copy mapper). Resist rebuilding anything the query/api layers already give you.

## Common Pitfalls

### Pitfall 1: `isPending` is `true` even when nothing is loading
**What goes wrong:** With `enabled: false` (params null), a naive `if (isPending) return <Skeleton/>` shows a skeleton on first paint before any search.
**Why it happens:** TanStack v5 splits `status` (pending/error/success) from `fetchStatus` (fetching/idle). `enabled:false` ⇒ `status:'pending'` + `fetchStatus:'idle'`.
**How to avoid:** Check `params === null` (idle) **before** `isPending` — the repo already does this; the `deriveStatus` helper encodes the correct order.
**Warning signs:** Skeleton flashes before the user ever searches.

### Pitfall 2: Auto-retry multiplies the 24-call fan-out
**What goes wrong:** Default `retry:3` on a query whose `queryFn` already makes up to 24 calls can spend ~96 calls per failed search → blows the ~1000/day quota fast.
**Why it happens:** TanStack retries the whole `queryFn`, not individual sub-calls.
**How to avoid:** `retry: (n, e) => e is 4xx ? false : n < 1` (Pattern 4). Prefer the manual Retry button for recovery.
**Warning signs:** 429s cascading after a single failed search.

### Pitfall 3: Empty vs error conflation on 200-with-null resolution
**What goes wrong:** When the API can't resolve `from`/`to`, it returns HTTP 200 with `connections: []` (and nullish `response.from`/`to`). If treated as an error, the user sees the wrong message.
**Why it happens:** `ConnectionsResponseSchema` has `connections: z.array(...).default([])` and `from/to: nullish()` — a null resolution is a **successful** empty response, not an `ApiError`.
**How to avoid:** `status === 'empty'` is `!isError && !isPending && count === 0`. This already covers the null-resolution case. `[VERIFIED: app/src/api/types.ts lines 65–68]`
**Optional enhancement:** `fetchConnectionWindow` currently discards `response.from`/`to`, so the UI can't say "we couldn't find those stations" specifically. Distinguishing that would require surfacing resolution info — treat as a nice-to-have, not a gate.

### Pitfall 4: Error boundary silently doesn't catch the failure you expect
**What goes wrong:** Wrapping the weather panel in a boundary and expecting it to catch an Open-Meteo network failure — it won't (async).
**Why it happens:** Boundaries catch render/lifecycle only.
**How to avoid:** Keep `isError` handling inside the panel (already present); use the boundary only for render-time throws (defense-in-depth).
**Warning signs:** A test that throws in a fetch mock expecting the fallback — it will surface as an unhandled rejection instead.

### Pitfall 5: OSM tiles blocked / rate-limited in production
**What goes wrong:** Map shows grey tiles on the deployed site.
**Why it happens:** OSM's tile usage policy expects an identifiable low-volume app and can throttle heavy/anonymous usage. Tiles are `<img>` loads (not CORS-gated), so failures are silent.
**How to avoid:** Low personal traffic is within policy; add a `tileerror` notice for degradation. Do **not** proxy (out of scope / no backend). `[CITED: operations.osmfoundation.org/policies/tiles]`
**Warning signs:** Blank map tiles only in production, fine in dev.

## Runtime State Inventory

Not a rename/refactor/migration phase — greenfield resilience + deploy. Section omitted per template rules. (Explicitly: no stored data keys, no OS-registered state, no secrets/env renames involved.)

## Code Examples

### Skeleton (Tailwind v4, no new dep) — D-02
```tsx
// features/results/ResultsListSkeleton.tsx
export function ResultsListSkeleton() {
  return (
    <div aria-live="polite" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Loading connections…</span>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="animate-pulse rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 h-4 w-1/3 rounded bg-slate-200" />
          <div className="mb-2 h-3 w-2/3 rounded bg-slate-100" />
          <div className="h-3 w-1/2 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  )
}
```
> Keep the existing `Loading connections…` text as the `sr-only` label so the current a11y test (`getByText`) can be updated to a `findByText` on an accessible name, or assert `aria-busy`. Coordinate with the test update.

### ResultsRegion state model wiring (sketch)
```tsx
const { best, all, isPending, isError, error, refetch, isFetching } = useConnections(params)
const status = deriveStatus(params, isPending, isError, all.length)

if (status === 'idle') return null
if (status === 'loading') return <ResultsListSkeleton />
if (status === 'error') return (
  <div className="flex flex-col items-start gap-3 py-6">
    <p className="text-[16px] text-slate-900">{connectionErrorCopy(error)}</p>
    <button
      type="button"
      onClick={() => refetch()}
      disabled={isFetching}
      aria-busy={isFetching}
      className="rounded-lg border border-[#EB0000] px-4 py-2 text-[14px] font-semibold text-[#EB0000] hover:bg-[#EB0000] hover:text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2"
    >
      {isFetching ? 'Retrying…' : 'Try again'}
    </button>
  </div>
)
if (status === 'empty') return (/* existing "No connections found" block */)
// status === 'ready' → existing master-detail grid
```

### Query-layer pass-through (surface error + refetch + isFetching)
```ts
// useConnections.ts — widen the return type
export interface UseConnectionsResult {
  best: RankedTrip | null
  all: RankedTrip[]
  isPending: boolean
  isError: boolean
  error: unknown              // ApiError at runtime
  isFetching: boolean
  refetch: () => void
}
// ...
return {
  best: ranked.best, all: ranked.all,
  isPending: windowQuery.isPending,
  isError: windowQuery.isError,
  error: windowQuery.error,
  isFetching: windowQuery.isFetching,
  refetch: () => { void windowQuery.refetch() },
}
```
> Mind `exactOptionalPropertyTypes: true` and `noUncheckedIndexedAccess` (established constraints) — `error: unknown` avoids optional-property friction; keep `refetch` non-optional.

### Deploy config — Netlify (recommended)
```toml
# app/netlify.toml   (base = app/ since the Vite project lives in app/)
[build]
  base = "app"
  command = "npm run build"
  publish = "dist"

[[redirects]]     # SPA fallback: every path → index.html (200, not 301)
  from = "/*"
  to = "/index.html"
  status = 200
```
Equivalent one-liner alternative (place at `app/public/_redirects` so it's copied into `dist/`):
```
/*    /index.html   200
```
Terminal deploy (optional; git-connected deploy needs none of this):
```bash
cd app
npm run build          # tsc -b && vite build → app/dist
npx netlify deploy --dir=dist --prod
```
> **No Vite `base` change** — Netlify serves at domain root, so the default `base: '/'` is correct and Leaflet CSS/asset URLs resolve. `[CITED: docs.netlify.com — redirects/rewrites + SPA]`

### Deploy config — Vercel (equally valid alternative)
```json
// app/vercel.json  — Vite is auto-detected; this only pins SPA fallback explicitly
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```
Set Vercel "Root Directory" = `app`. `[CITED: vercel.com/docs — SPA rewrites]`

### GitHub Pages (only if a *.github.io URL is required)
Requires Vite `base`:
```ts
// vite.config.ts
export default defineConfig({ base: '/jobcloud00/', /* ...plugins */ })
```
Plus a `404.html` = copy of `index.html` for SPA fallback. More moving parts → not recommended vs Netlify/Vercel.

### MSW test handlers (all three failure shapes)
```ts
const URL = 'https://transport.opendata.ch/v1/connections'
// network failure:
server.use(http.get(URL, () => HttpResponse.error()))
// 429 quota:
server.use(http.get(URL, () => new HttpResponse(null, { status: 429 })))
// empty-200 (also the null-resolution case):
server.use(http.get(URL, () => HttpResponse.json({ connections: [] })))
```

### Retry-button flow test (real timers, retry:false wrapper)
```tsx
it('retries on click and recovers', async () => {
  // 1) fail first
  server.use(http.get(URL, () => new HttpResponse(null, { status: 500 })))
  const user = userEvent.setup()
  render(<ResultsRegion params={PARAMS} />, { wrapper: makeWrapper() }) // retry:false client
  const retry = await screen.findByRole('button', { name: /try again/i })
  // 2) swap to success, then click
  server.use(windowHandler())
  await user.click(retry)
  expect(await screen.findByRole('listbox', { name: 'Connections' })).toBeInTheDocument()
})
```
> Use the repo's existing `makeWrapper()` (QueryClient with `retry:false`) so tests are deterministic — auto-retry is exercised separately or left to the (bounded) default. Established pattern: real timers + `findBy*`.

### Error-boundary test
```tsx
it('isolates a panel render throw', () => {
  const Boom = () => { throw new Error('boom') }
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<ErrorBoundary fallback={<p>Map isn't available right now.</p>}><Boom /></ErrorBoundary>)
  expect(screen.getByText("Map isn't available right now.")).toBeInTheDocument()
  spy.mockRestore()
})
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `isLoading` flag | `isPending` (status) + `isFetching` (fetchStatus) split | TanStack Query v5 | Skeleton vs background-refetch are cleanly separable |
| Eager-import heavy libs | Route/feature `React.lazy` + Rollup chunks | Vite/React norm | Optional Leaflet stays out of initial bundle |
| Manual retry loops | Declarative `retry`/`retryDelay` | TanStack v4+ | Less code, bounded backoff |

**Deprecated/outdated:**
- `isLoading` as the loading gate: in v5 prefer `isPending` (still exists but `isPending` is the canonical "no data yet"). `[CITED: tanstack.com/query/v5 migration]`

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | transport.opendata.ch sends permissive CORS so the deployed origin can call it directly (works in dev today, no proxy) | Ship / CORS | If it's dev-only allowlist, prod calls fail → would need a documented client fallback (no backend). **Verify from deployed URL.** |
| A2 | Open-Meteo returns `Access-Control-Allow-Origin: *` (keyless public API) | Ship / CORS | Weather panel errors in prod; already degrades to its error state, so non-fatal |
| A3 | OSM tile usage from a low-traffic personal deploy is within the tile policy | Pitfall 5 | Throttling → grey tiles; degrades gracefully, non-fatal |
| A4 | Leaflet contributes ~150–160 KB to the bundle (context cites ~315→475 KB growth) | Bundle | If larger, lazy-loading is even more valuable — no downside |
| A5 | `fetchConnectionWindow` surfaces the first `ApiError` as `query.error` (so `instanceof` works in the copy mapper) | Pattern 3 | Verified by reading the call chain; low risk |
| A6 | Netlify/Vercel latest CLIs (26.2.0 / 54.21.1) behave as documented for zero-config Vite SPA | Deploy | Config is standard; low risk |

## Open Questions (RESOLVED)

1. **Which host — Netlify vs Vercel?** — **RESOLVED:** Netlify (simplest `_redirects`); locked in 05-04. Either satisfies D-08.
   - What we know: both root-serve, both zero-config for Vite, both give an instant public URL, both need a one-line SPA fallback.
   - What's unclear: user/account preference only.
   - Recommendation: **Netlify** (simplest `_redirects`), but either satisfies D-08. Decide at plan time.
2. **Does the ranking micro-copy make the cut?** — **RESOLVED:** Optional; 05-02 Task 3 adds it only if trivial, else deferred to v2. Not a success gate.
   - What we know: it's explicitly nice-to-have (`D` discretion), not a success gate.
   - Recommendation: add a one-line "Fewest changes" / "Fastest" tag in `DetailPanel` header only if trivial; otherwise defer to v2.
3. **Confirm CORS from the *deployed* origin (A1/A2).** — **RESOLVED:** Explicit human-verify acceptance step in 05-04 Task 2 (open live URL, run one search + open map + weather).
   - Recommendation: make it an explicit acceptance step in the deploy plan (open the live URL, run one search + open map + weather).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node/npm (build) | `npm run build` | ✓ (repo builds) | project toolchain | — |
| `netlify-cli` | optional terminal deploy | ✗ (not installed) | — | Git-connected deploy (no install) or `npx netlify-cli` |
| Netlify/Vercel account | public URL | ? (user) | — | GitHub Pages (already have the repo) |
| Internet egress to transport/OSM/Open-Meteo | runtime data | ✓ (npm reachable; works in dev) | — | none (client-only by design) |

**Missing dependencies with no fallback:** none blocking.
**Missing dependencies with fallback:** deploy CLI (use git-connected deploy or `npx`); a specific host (three viable options).

## Validation Architecture

`workflow.nyquist_validation` is `true` → section included.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.10 (jsdom) + RTL 16.3.2 + user-event 14.6.1 + MSW 2.14.6 |
| Config file | `app/vite.config.ts` (`test` block); setup `app/src/test/setup.ts` |
| Quick run command | `cd app; npx vitest run src/features/results` |
| Full suite command | `cd app; npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RESIL-01 | Loading shows skeleton (not bare text) | unit/RTL | `npx vitest run src/features/results/ResultsRegion.test.tsx` | ✅ (extend) |
| RESIL-01 | Empty ≠ error, incl. 200-null-resolution | unit/RTL | same | ✅ (extend) |
| RESIL-01 | Network/4xx/5xx/429 → friendly copy + Retry | unit/RTL | same | ✅ (extend: add 429 + retry-click cases) |
| RESIL-01 | 429 → distinct "too many requests" copy | unit | `npx vitest run src/features/results/connectionErrorCopy.test.ts` | ❌ Wave 0 |
| RESIL-01 | Quota-safe retry policy (no retry on 4xx) | unit | `npx vitest run src/features/results/useConnectionWindow.test.tsx` | ✅ (extend) |
| SC-4 | Weather panel: loading/error+retry/no-data | unit/RTL | `npx vitest run src/features/weather` | ✅ (extend: retry) |
| SC-4 | Map/weather render-throw isolated by boundary | unit/RTL | `npx vitest run src/ui/ErrorBoundary.test.tsx` | ❌ Wave 0 |
| SC-5 | Build produces static `dist/`; lazy chunk emitted | smoke | `cd app; npm run build` (assert Leaflet in a separate chunk) | manual/CI |
| SC-5 | Live URL loads + external origins work | manual | open deployed URL; search + map + weather | manual-only (deploy gate) |

### Sampling Rate
- **Per task commit:** `cd app; npx vitest run <touched feature dir>`
- **Per wave merge:** `cd app; npm test`
- **Phase gate:** full suite green + successful `npm run build` before `/gsd-verify-work`; live-URL check is the deploy acceptance step.

### Wave 0 Gaps
- [ ] `src/features/results/connectionErrorCopy.ts` + `.test.ts` — 429 vs network vs generic copy (covers RESIL-01)
- [ ] `src/ui/ErrorBoundary.tsx` + `src/ui/ErrorBoundary.test.tsx` — render-throw isolation (covers SC-4)
- [ ] `src/features/results/ResultsListSkeleton.tsx` — skeleton (+ assert `aria-busy`/`sr-only` label)
- [ ] Extend `ResultsRegion.test.tsx` — 429 copy + Retry-click recovery flow
- [ ] Extend `useConnectionWindow.test.tsx` — assert no retry on 4xx, ≤1 retry on 5xx
- [ ] Framework install: none — infra already covers all requirements.

## Security Domain

`workflow.security_enforcement` is `true`, ASVS level 1 → section included.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No auth; keyless public APIs |
| V3 Session Management | no | No sessions; client-only SPA |
| V4 Access Control | no | No protected resources |
| V5 Input Validation | yes | Zod (`ConnectionsResponseSchema`) validates every response; `buildUrl` percent-encodes all params (already in `client.ts`) |
| V6 Cryptography | no | No secrets/keys in the client (nothing to protect) |
| V7 Error Handling & Logging | yes | `connectionErrorCopy` must not leak `error.message`/status to UI (D-04); no secrets in logs |
| V14 Config | yes | Deploy over HTTPS (Netlify/Vercel default); no API keys committed |

### Known Threat Patterns for a keyless client-only SPA
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS via rendered API text (station names in map/copy) | Tampering | React auto-escapes JSX; never `dangerouslySetInnerHTML` |
| Info disclosure via raw error objects | Information Disclosure | Friendly-copy mapper only; no status/message rendered (D-04) |
| Quota exhaustion / self-DoS via retry storms | Denial of Service | Bounded `retry` (Pattern 4) + Phase-4 caching (`staleTime`) |
| Untrusted response shape crashes UI | Tampering | Zod validation → `ApiError('parse')`; `noUncheckedIndexedAccess` guards indexing |
| Mixed content (http asset on https site) | Tampering | All origins are `https://` (transport/OSM/Open-Meteo); host is HTTPS |

> No new attack surface is introduced: no backend, no auth, no secrets, no new third-party origins beyond those already merged (OSM, Open-Meteo). The main security-relevant Phase-5 act is **not leaking internals in error copy** (D-04), enforced by `connectionErrorCopy` + its unit test.

## Sources

### Primary (HIGH confidence)
- Repo source read directly: `ResultsRegion.tsx`, `useConnections.ts`, `useConnectionWindow.ts`, `fetchConnectionWindow.ts`, `api/client.ts`, `api/connections.ts`, `api/types.ts`, `queryClient.ts`, `main.tsx`, weather + map feature files, `DetailPanel.tsx`, `SearchBar.tsx`, `test/setup.ts`, `ResultsRegion.test.tsx`, `package.json`, `vite.config.ts`, `index.html`.
- `npm view` (2026-07-08): `@tanstack/react-query 5.101.2`, `netlify-cli 26.2.0`, `vercel 54.21.1`, `gh-pages 6.3.0`.
- `.planning/config.json`, `.planning/ROADMAP.md` §Phase 5, `.planning/REQUIREMENTS.md` (RESIL-01), `05-CONTEXT.md`.

### Secondary (MEDIUM confidence)
- TanStack Query v5 docs (status vs fetchStatus, retry/retryDelay defaults) — CITED, not fetched live this session.
- React 19 docs (error boundaries are class-only; boundaries don't catch async/event errors) — CITED.
- Netlify / Vercel SPA redirect docs — CITED.

### Tertiary (LOW confidence)
- OSM tile usage policy specifics (throttling behavior) — CITED from memory of operations.osmfoundation.org; verify if map reliability becomes a concern.
- Production CORS behavior of transport.opendata.ch / Open-Meteo from the deployed origin — ASSUMED (works in dev); verify from the live URL (A1/A2).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — read from pinned `package.json` and cross-checked on npm.
- Architecture / state model: HIGH — derived from the actual repo code and existing tests.
- Retry/backoff + quota math: HIGH — repo constants (`MAX_CALLS_PER_DIRECTION`) × TanStack defaults (CITED).
- Deploy specifics: MEDIUM — standard host config; production CORS is ASSUMED pending a live check.
- Pitfalls: HIGH for code-level ones; MEDIUM for OSM/CORS runtime behavior.

**Research date:** 2026-07-08
**Valid until:** ~2026-08-07 (stable stack; deploy host UIs/CLIs move faster — re-check CLI flags if deploying later).

---

## Recommended approach (planner: act on this directly)

1. **Query layer first.** Widen `useConnectionWindow` (add quota-safe `retry` policy) and `useConnections` (pass through `error`, `refetch`, `isFetching`). This unblocks everything else.
2. **State model.** Add `deriveStatus()` + drive `ResultsRegion` off the single `idle|loading|error|empty|ready` discriminant. Add `ResultsListSkeleton` (Tailwind `animate-pulse`) and `connectionErrorCopy(ApiError)` (429 → distinct copy, no leaks). Wire the Retry button to `refetch()`, disabled while `isFetching`.
3. **Panel isolation.** Add `ui/ErrorBoundary.tsx`; in `DetailPanel` wrap each panel individually. Audit weather (add a Retry to its error branch — it already has loading/error/no-data). Map tile outages degrade to grey tiles + optional `tileerror` notice.
4. **Bundle.** Lazy-load `TripMap` via `React.lazy` + `Suspense` in `TripMapSection` (keeps the single deletable wire-in). Verify Leaflet lands in a separate chunk via `npm run build`.
5. **Ship.** Deploy to **Netlify** (root-served, no Vite `base` change; SPA fallback via `app/public/_redirects` = `/*  /index.html  200` or `netlify.toml`). Then run the live-URL acceptance check: one search + open map + open weather to confirm all three external origins work in production (closes A1/A2).
6. **Tests.** Fill Wave-0 gaps (copy mapper, ErrorBoundary), extend `ResultsRegion`/`useConnectionWindow` tests (429 copy, retry-click recovery, no-retry-on-4xx). Keep the established real-timers + `retry:false` wrapper pattern.
