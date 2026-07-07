# Architecture Research

**Domain:** Client-only React SPA over a public transit REST API (Swiss multimodal route finder)
**Researched:** 2026-07-07
**Confidence:** HIGH (API response shapes verified live against `transport.opendata.ch`; frontend patterns are well-established)

## Standard Architecture

The whole product is a **static, client-only SPA**. There is no backend of our own — the
browser calls `transport.opendata.ch` directly (the API sends permissive CORS headers, so
this works from any origin). The interesting architecture is therefore *internal layering*,
not distributed services: keep the network/IO edge, the pure domain logic (mode extraction +
ranking), and the React UI cleanly separated so the scoring core stays unit-testable.

### System Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                          UI Layer (React)                              │
├──────────────────────────────────────────────────────────────────────┤
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐        │
│  │ SearchForm │  │ StationIn- │  │ ResultsList│  │ Connection │        │
│  │            │  │ put (auto) │  │            │  │ Card + Legs│        │
│  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘        │
│        │               │               │               │              │
├────────┼───────────────┼───────────────┼───────────────┼──────────────┤
│        │      Hooks / Data-fetching Layer (TanStack Query)             │
│  ┌─────┴───────────────┴───┐        ┌───┴───────────────┴────────┐     │
│  │ useStationAutocomplete  │        │ useConnections (ranked)     │     │
│  │  (debounced /locations) │        │  (/connections + rank)      │     │
│  └───────────┬─────────────┘        └────────────┬───────────────┘     │
├──────────────┼────────────────────────────────── ┼────────────────────┤
│              │        Domain Layer (pure, no React, no fetch)          │
│  ┌───────────┴──────────┐  ┌──────────────────────┴────────────────┐   │
│  │ mode extraction      │  │ rankConnections() — scoring / sort     │   │
│  │ (category → ModeClass│  │ (fewest distinct types + duration)     │   │
│  └──────────────────────┘  └────────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────────────────┤
│                    API Client Layer (fetch + typed models)             │
│  ┌──────────────────────┐  ┌──────────────────────┐                    │
│  │ locations(query)     │  │ connections(params)  │  + raw API types    │
│  └──────────────────────┘  └──────────────────────┘                    │
└───────────────────────────────┬──────────────────────────────────────┘
                                 │  HTTPS (CORS, no API key)
                        ┌────────┴─────────┐
                        │ transport.       │
                        │ opendata.ch /v1  │
                        └──────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| **API client** (`src/api/`) | Build URLs, `fetch`, parse JSON, expose typed functions; owns the *raw* API response types | Thin async functions returning typed DTOs; throws typed `ApiError` |
| **Domain / scoring** (`src/lib/scoring/`) | Extract transport modes from sections; compute score; sort connections. **Pure — no fetch, no React** | Plain TS functions + enums; 100% unit-testable |
| **Data-fetching hooks** (`src/features/*/hooks/`) | Bridge React ↔ API client; caching, debounce, loading/error state | TanStack Query `useQuery` wrappers |
| **Search feature** (`src/features/search/`) | Form inputs, autocomplete, date/time, leave/arrive toggle, submit → search params | Controlled components + `useReducer` for form state |
| **Results feature** (`src/features/results/`) | Render ranked list, expandable legs, mode icons, empty/error/loading UI | Presentational components fed by ranked data |
| **Shared UI/hooks** (`src/components/`, `src/hooks/`) | Reusable primitives (`useDebounce`, buttons, spinners) | Stateless where possible |

## Recommended Project Structure

```
src/
├── api/                        # Network edge — the ONLY place fetch lives
│   ├── client.ts               # base fetch wrapper, ApiError, query-string builder
│   ├── locations.ts            # locations(query) -> Station[]
│   ├── connections.ts          # connections(params) -> Connection[]
│   └── types.ts                # RAW API DTOs (Station, Connection, Section, Journey, Checkpoint)
├── lib/                        # Pure, framework-free domain logic
│   ├── scoring/
│   │   ├── modes.ts            # category -> ModeClass mapping + extractModes(connection)
│   │   ├── rank.ts             # scoreConnection() + rankConnections()
│   │   ├── modes.test.ts
│   │   └── rank.test.ts
│   └── time/
│       ├── duration.ts         # parseDuration("00d03:06:00") -> minutes; formatDuration()
│       └── duration.test.ts
├── features/
│   ├── search/
│   │   ├── components/
│   │   │   ├── SearchForm.tsx
│   │   │   ├── StationInput.tsx        # autocomplete field
│   │   │   ├── DateTimePicker.tsx
│   │   │   └── LeaveArriveToggle.tsx
│   │   ├── hooks/
│   │   │   └── useStationAutocomplete.ts
│   │   └── state/
│   │       └── searchParams.ts         # reducer + types for the form
│   └── results/
│       ├── components/
│       │   ├── ResultsList.tsx
│       │   ├── ConnectionCard.tsx      # summary row, click-to-expand
│       │   ├── LegList.tsx             # per-leg detail
│       │   └── ModeIcon.tsx
│       └── hooks/
│           └── useConnections.ts       # fetch + rank
├── components/                 # shared UI primitives (Spinner, ErrorState, EmptyState)
├── hooks/                      # shared hooks (useDebounce)
├── App.tsx
└── main.tsx
```

### Structure Rationale

- **`api/` is the single network seam.** Every `fetch` and every raw-DTO type lives here. If
  the API changes or we later add a proxy, only this folder moves. Everything downstream
  consumes typed models, not `Response` objects.
- **`lib/scoring/` and `lib/time/` are pure and React-free.** This is the heart of the product
  (the "fewest distinct types" ranking). Keeping it out of components/hooks means it is tested
  with plain function calls — no rendering, no mocking `fetch`, no async. This is the most
  important boundary in the app.
- **Feature folders (`search/`, `results/`) colocate UI + hooks + local state.** The app has
  exactly two feature areas; feature-first (not type-first `components/hooks/` at the root)
  keeps related code together and makes each feature independently understandable.
- **`components/` + `hooks/` at root hold only genuinely shared primitives** to avoid premature
  "shared" dumping grounds.

## Architectural Patterns

### Pattern 1: Pure domain core, imperative shell

**What:** All ranking/scoring/mode logic is pure functions in `lib/`. Fetching, caching, and
rendering (the "shell") live in `api/`, hooks, and components. Data flows *in* as plain typed
objects; ranked results flow *out*.
**When to use:** Whenever business logic has real complexity worth testing — the scoring rule
here is exactly that.
**Trade-offs:** One extra mapping step (raw DTO → what scoring needs), but buys trivial testing
and lets the scoring formula evolve without touching UI or network code.

**Example:**
```typescript
// lib/scoring/rank.ts — no imports from react or api/client
export function rankConnections(conns: Connection[]): RankedConnection[] {
  const durations = conns.map(c => parseDuration(c.duration));
  const minD = Math.min(...durations);
  const maxD = Math.max(...durations);
  return conns
    .map((c, i) => ({ connection: c, score: scoreConnection(c, durations[i], minD, maxD) }))
    .sort(compareRanked); // ascending: lower score = better = index 0
}
```

### Pattern 2: Typed API client with raw DTO isolation

**What:** `api/types.ts` mirrors the *actual* JSON shape from `transport.opendata.ch`. Functions
in `api/` return these DTOs; nothing else in the app constructs URLs or touches JSON.
**When to use:** Always, for any external API — it localizes breakage and gives autocomplete.
**Trade-offs:** You must keep DTO types honest with the live API (verified below). Worth it.

**Example (verified field shapes):**
```typescript
// api/types.ts — confirmed live 2026-07-07
export interface Station { id: string; name: string; coordinate: Coordinate; icon?: string; }
export interface Journey { name: string; category: string; categoryCode?: number;
  number?: string; operator?: string; to?: string; passList: Checkpoint[]; }
export interface Section { journey: Journey | null; walk: { duration: number | null } | null;
  departure: Checkpoint; arrival: Checkpoint; }
export interface Checkpoint { station: Station; departure: string | null; arrival: string | null;
  departureTimestamp: number | null; arrivalTimestamp: number | null;
  delay: number | null; platform: string | null; }
export interface Connection { from: Checkpoint; to: Checkpoint; duration: string;
  transfers: number; products: string[]; sections: Section[]; }
```

### Pattern 3: Server-state via TanStack Query, form-state via useReducer

**What:** Treat API responses as *server state* owned by TanStack Query (caching, dedupe,
loading/error, staleness). Treat the search form as *client state* owned by a `useReducer`.
Don't mix them into one global store.
**When to use:** Any CRUD-free read-heavy SPA. This app is a textbook fit.
**Trade-offs:** One dependency (TanStack Query). Avoids hand-rolling caching/debounce/race
handling and eliminates the need for Redux/Zustand entirely.

**Example:**
```typescript
// features/results/hooks/useConnections.ts
export function useConnections(params: SearchParams | null) {
  return useQuery({
    queryKey: ['connections', params],
    enabled: !!params,                       // only fetch after submit
    queryFn: () => connections(params!),
    staleTime: 60_000,                       // timetables barely change minute-to-minute
    select: rankConnections,                 // ranking runs on cached data, memoized by RQ
  });
}
```

## Data Flow

### Request Flow

```
[User types in StationInput]
    → useDebounce(300ms) → useStationAutocomplete → api.locations(query)
    → Station[] → suggestion dropdown

[User submits SearchForm]
    → searchParams reducer → SearchParams object
    → useConnections(params) → api.connections(params)
    → raw Connection[]  → rankConnections() (select)  → RankedConnection[]
    → ResultsList (index 0 = recommended)
```

### State Management

```
Client state (useReducer):  from, to, date, time, mode(leave|arrive)
        │ submit
        ▼
Server state (TanStack Query cache):  keyed by ['connections', params]
        │ select: rankConnections
        ▼
Derived view state:  ranked list + expanded-card id (local useState in ResultsList)
```

### Key Data Flows

1. **Autocomplete:** keystroke → debounce (300ms) → `enabled: query.length >= 2` guard →
   `/v1/locations?query=` → cache per query string (so re-typing is instant). Prevents hammering
   the API (rate limit ≈ 3 req/s, ~1000/day per IP — debounce is a correctness concern, not just polish).
2. **Journey search:** submit → `/v1/connections?from&to&date&time&isArrivalTime=0|1&limit=6` →
   rank in `select` → render. Refetch only when params change (query key).
3. **Expand legs:** pure client state — no network. The `sections[]` are already in the cached
   connection; `LegList` just renders `passList`/checkpoints.

## Scaling Considerations

This is a static SPA with no backend; "scaling" is about the **third-party API budget and client
performance**, not our servers.

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0–1k users | Ship static assets to any CDN/host (Vite build). Direct API calls. Nothing else needed. |
| 1k–100k users | Watch the shared 1000-req/day-per-IP limit only matters *per client IP*, so per-user it's fine; add generous `staleTime` + autocomplete debounce to stay well under 3 req/s per user. Consider a tiny caching proxy only if you hit limits. |
| 100k+ users | If the public API becomes a bottleneck/ToS concern, introduce a thin backend-for-frontend (cache + rate-limit shaping). The `api/` seam means the app barely changes. |

### Scaling Priorities

1. **First bottleneck: autocomplete request volume.** Fix with debounce (300ms) + min length (2) +
   per-query caching. This is the #1 thing to get right.
2. **Second bottleneck: API availability / latency.** Fix with TanStack Query retries (1–2),
   timeouts, and graceful error UI; degrade to a clear "service unavailable" state.

## Anti-Patterns

### Anti-Pattern 1: Scoring logic inside components

**What people do:** Compute "fewest modes" and sort inside `ResultsList.tsx` with `useMemo`.
**Why it's wrong:** Couples the core algorithm to React; forces render-based tests; invites
duplicated/inconsistent logic.
**Do this instead:** Put it in `lib/scoring/`, import it into a `select`/hook. Test it with plain
function calls.

### Anti-Pattern 2: Leaking raw `Response`/JSON everywhere

**What people do:** Call `fetch` in components and pass untyped JSON around.
**Why it's wrong:** Every component becomes coupled to the API shape; a field rename breaks the app
in scattered places with no type errors.
**Do this instead:** Confine `fetch` and raw DTOs to `api/`; return typed models.

### Anti-Pattern 3: Reaching for Redux / a global store

**What people do:** Add Redux/Zustand for "the search state and results."
**Why it's wrong:** Server data belongs in a query cache; form data is local. A global store adds
boilerplate and a second source of truth for cached responses.
**Do this instead:** TanStack Query for server state + `useReducer` for the form.

### Anti-Pattern 4: Counting transfers instead of distinct types

**What people do:** Rank by `connection.transfers`.
**Why it's wrong:** The product's whole thesis is *distinct transport types*, not transfer count.
A 2-transfer all-train trip should beat a 1-transfer train+bus trip.
**Do this instead:** Extract the *set* of mode classes and rank by its size (see scoring below).

---

## Scoring / Ranking Design (the core algorithm)

This is the heart of the app and lives entirely in `lib/scoring/` as pure functions.

### Step 1 — Transport-type extraction (`modes.ts`)

Each `Section` is either a **walk** (`section.walk` truthy / `section.journey === null`) or a
**vehicle** leg carrying `section.journey.category` (verified values seen live: `IC`, `IR`, `S`,
`B`, `T`, plus the `icon` field on locations gives `train`/`bus`). Collapse the many rail
*subtypes* into a single `TRAIN` class — the user cares about "train vs bus vs tram", not
"IC vs IR".

```typescript
export enum ModeClass { TRAIN='TRAIN', BUS='BUS', TRAM='TRAM', BOAT='BOAT',
  CABLEWAY='CABLEWAY', METRO='METRO', WALK='WALK', OTHER='OTHER' }

// category (short code) -> ModeClass. Rail subtypes all fold into TRAIN.
const CATEGORY_MAP: Record<string, ModeClass> = {
  IC:ModeClass.TRAIN, ICE:ModeClass.TRAIN, EC:ModeClass.TRAIN, IR:ModeClass.TRAIN,
  RE:ModeClass.TRAIN, R:ModeClass.TRAIN, S:ModeClass.TRAIN, SN:ModeClass.TRAIN,
  PE:ModeClass.TRAIN, RJ:ModeClass.TRAIN, RJX:ModeClass.TRAIN, TGV:ModeClass.TRAIN,
  EN:ModeClass.TRAIN, NJ:ModeClass.TRAIN, ICN:ModeClass.TRAIN,
  B:ModeClass.BUS, BUS:ModeClass.BUS, NFB:ModeClass.BUS, EXB:ModeClass.BUS, KB:ModeClass.BUS,
  T:ModeClass.TRAM, TRAM:ModeClass.TRAM,
  BAT:ModeClass.BOAT,
  FUN:ModeClass.CABLEWAY, GB:ModeClass.CABLEWAY, PB:ModeClass.CABLEWAY,
  CC:ModeClass.CABLEWAY, FUB:ModeClass.CABLEWAY,
  M:ModeClass.METRO,
};

export function sectionMode(s: Section): ModeClass {
  if (s.walk || !s.journey) return ModeClass.WALK;
  return CATEGORY_MAP[s.journey.category?.toUpperCase()] ?? ModeClass.OTHER;
}

export function distinctVehicleTypes(c: Connection): number {
  const set = new Set<ModeClass>();
  for (const s of c.sections) {
    const m = sectionMode(s);
    if (m !== ModeClass.WALK) set.add(m);   // walking is NOT a "transport type"
  }
  return set.size;
}
```

**Design decisions (rationale):**
- **Walk excluded from the distinct-type count.** Users reading "least number of different modes
  of transport" don't think of walking as a mode. But walking still inflates `duration`, which is
  the tiebreaker — so excessive walking is penalized *there*, not double-counted.
- **Rail subtypes collapse to one `TRAIN`.** An IC→IR trip is "all train" to a user = 1 type.
- **Unknown categories → `OTHER` (counts as one type).** Fail safe: never silently merge two
  unrelated unknown modes, never crash.

### Step 2 — Duration parsing (`time/duration.ts`)

`connection.duration` is a string like `"00d03:06:00"` (`dd`d`hh:mm:ss`), verified live.

```typescript
export function parseDuration(d: string): number { // -> minutes
  const m = /^(\d+)d(\d{2}):(\d{2}):(\d{2})$/.exec(d);
  if (!m) return NaN;
  const [, days, hh, mm] = m;
  return (+days)*1440 + (+hh)*60 + (+mm);
}
```

### Step 3 — The scoring formula (`rank.ts`)

**Requirement:** primarily minimize distinct transport types; use duration as the *blend* and
*tiebreaker*; fixed formula, no user tuning.

**Proposal — soft-lexicographic blend:**

```
score(c) = distinctVehicleTypes(c) + α · normalizedDuration(c)      (lower is better)

where  normalizedDuration(c) = (dur(c) − minDur) / (maxDur − minDur)   ∈ [0, 1]
       α = 0.5                    (fixed blend weight, 0 < α < 1)
       minDur / maxDur are taken over the connections in THIS result batch
       (if maxDur == minDur, normalizedDuration = 0)
```

**Tiebreak** (only when `score` is equal within a tiny epsilon): fewer `transfers`, then earlier
`arrivalTimestamp`.

```typescript
export function scoreConnection(c: Connection, dur: number, minD: number, maxD: number): number {
  const norm = maxD > minD ? (dur - minD) / (maxD - minD) : 0;
  return distinctVehicleTypes(c) + 0.5 * norm;
}
```

**Why this formula (rationale):**
- **Type count strictly dominates.** One extra distinct type adds a full `+1.0` to the score,
  while the duration term can contribute at most `α = 0.5`. So a connection with fewer distinct
  types **always** outranks one with more — no amount of duration difference can cross a type
  boundary. This precisely honors "primarily minimizes distinct types."
- **Duration is a genuine blend within a tier.** Among connections with the *same* type count,
  the normalized-duration term (continuous, 0..1) orders them by speed — that's the "duration as
  blend/tiebreaker" requirement, and it's smooth rather than a hard tie.
- **Batch-relative normalization** keeps the duration term scale-free and comparable regardless of
  whether the trip is 10 min or 4 h; the API returns a small batch (`limit≈6`), so min/max over the
  batch is cheap and stable.
- **`α` is a single fixed knob**, matching the "no user-facing slider" decision. If product ever
  wants duration to be able to override an extra type, raising `α ≥ 1` introduces true
  cross-tier blending — but the recommended default (`0.5`) is strictly type-first, which is what
  the PROJECT.md intent asks for.

**Testability:** `scoreConnection`, `distinctVehicleTypes`, `sectionMode`, `parseDuration`, and
`rankConnections` are all pure — feed fixture `Connection` objects (captured from the live API),
assert on numbers and ordering. No React, no network, no async. Recommended test cases:
all-train (1 type) beats train+bus (2 types) regardless of duration; among two all-train options
the faster one wins; empty/single-connection batches don't divide by zero; unknown category →
`OTHER`; walk-only differences change duration ordering but not type count.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| `transport.opendata.ch /v1/locations` | `GET ?query=<text>[&type=station]` → `{ stations: Station[] }` | Debounce 300ms; min length 2; `icon` field gives mode hint. Verified shape. |
| `transport.opendata.ch /v1/connections` | `GET ?from=&to=&date=YYYY-MM-DD&time=HH:MM&isArrivalTime=0\|1&limit=6` | `isArrivalTime=1` = "Arrive by", `0` = "Leave at". Returns `{ connections: Connection[] }`. CORS-enabled, no API key. Rate limit ~3 req/s, ~1000/day per IP. Verified shape. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| components ↔ hooks | React hooks return `{data,isLoading,isError}` | Components never call `api/` directly |
| hooks ↔ api client | plain async function calls | Hooks own caching/debounce; client owns fetch |
| hooks/select ↔ scoring | plain function call (`rankConnections`) | Scoring is pure; injected via `select` |
| api client ↔ scoring | **none** (deliberate) | Scoring depends only on DTO *types*, not the client |

## Sources

- `transport.opendata.ch` live API responses (`/v1/locations`, `/v1/connections`) — field shapes,
  `duration` format, `category` values, walk-section shape **verified 2026-07-07** — HIGH
- transport.opendata.ch official docs (`https://transport.opendata.ch/docs.html`) — endpoints,
  `isArrivalTime` param, rate limits — HIGH
- TanStack Query docs — server-state caching / `select` / debounced-query patterns — HIGH
- React + Vite feature-folder conventions — established community practice — HIGH

---
*Architecture research for: client-only React/TS/Vite transit route finder*
*Researched: 2026-07-07*
