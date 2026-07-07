# Feature Research

**Domain:** Public-transport journey planner (web SPA, Swiss multimodal, transport.opendata.ch)
**Researched:** 2026-07-07
**Confidence:** HIGH (grounded in widely-known comparable products: SBB Mobile, Google Maps transit, search.ch timetable, Citymapper) / MEDIUM on exact API field availability (verify against live transport.opendata.ch responses during build)

## Executive Framing

Four reference products define user expectations for a Swiss transit planner:

- **SBB Mobile / SBB.ch** — the canonical Swiss expectation. Sets the bar for autocomplete quality, platform/track (Gleis) numbers, leave/arrive toggle, occupancy, and disruption info. Users in Switzerland *implicitly compare everything to SBB*.
- **search.ch (Fahrplan)** — beloved Swiss alternative. Fast, dense timetable, excellent autocomplete, clean leg breakdown, map view. Same underlying data world as our API (search.ch also has a public timetable API).
- **Google Maps transit** — sets global UX baseline for map-first planning, from/to swap, "Depart at / Arrive by / Last available", walking segments, and multi-option comparison.
- **Citymapper** — the "opinionated ranking" reference. It does not just show fastest; it labels routes ("Rain-safe", "Low walking", "Simplest"), which is the closest analogue to our **fewest-distinct-modes** differentiator. This is the product to study for *how to surface an opinionated ranking*.

Our core value — **minimize distinct transport types, duration as tiebreaker** — is a re-ranking layer on top of standard connection results. Almost everything else is table stakes that users will penalize us for missing. The single differentiator to nail is *making the "simpler journey" ranking legible and trustworthy*.

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels broken or amateur.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| From / To text inputs | Core of every planner | LOW | Two fields, top of screen |
| Station/stop autocomplete | SBB, search.ch, Google all do type-ahead; typing full names is unacceptable in CH (umlauts, long names) | MEDIUM | `/v1/locations?query=` with debounce (~250ms), keyboard nav (↑/↓/Enter/Esc), highlight match, show station type. Handle "Zür"→"Zürich HB" AND ASCII "Zur" | 
| From/To swap button | Universal (↑↓ icon between fields); return trips are constant | LOW | One button, swaps field values + re-queries if results present |
| Date + time picker | Planning future/past trips is expected | MEDIUM | Native `<input type=date/time>` acceptable for MVP; default to "now" |
| "Now" default + Leave-at/Arrive-by toggle | SBB & Google both offer Depart/Arrive; core of intent | MEDIUM | API supports `isArrivalTime=0/1`. Default = Leave at, now |
| Ranked list of connection options | Users want to compare, not one answer | LOW | API returns array; render as cards |
| Per-connection summary (dep/arr time, duration, # changes, mode icons) | The scannable "at a glance" row everyone expects | MEDIUM | Duration as `1h 24min`; changes count; mode icon chips |
| Expandable legs (click to see each section) | Users need to trust the route; see where to change | MEDIUM | API `sections[]` gives per-leg journey/walk detail |
| Walking segments shown distinctly | Every planner shows "walk 4 min"; needed at start/end/transfers | MEDIUM | API sections with no `journey` = walk; show footprint icon + duration |
| Mode icons + color coding | Instant visual parsing; SBB/search.ch use category colors | MEDIUM | Map API `category`/`categoryCode` (IC, IR, S, B, T, BAT…) to icon + color |
| Platform / track number (Gleis) | *Strong* Swiss expectation — SBB shows it prominently; travelers rely on it | LOW–MEDIUM | API exposes `platform` on departure/arrival & sections; show when present, degrade silently when null |
| Number of changes / transfers | Primary decision factor besides time | LOW | API `transfers` field |
| Loading state | Network calls are visible; no spinner = "is it broken?" | LOW | Skeleton cards or spinner on submit |
| Empty / no-results state | Real occurrence (no service late night, bad pair) | LOW | Friendly "no connections found" + suggestions |
| Error state (API down / rate-limited / offline) | API availability is an explicit project constraint | MEDIUM | Distinguish network vs 4xx/5xx vs empty; retry affordance |
| Input validation (missing/identical from-to) | Prevent dead-end queries | LOW | Disable submit until both set; warn if from==to |
| Responsive / mobile layout | Transit planning is a phone activity | MEDIUM | Web-first responsive per PROJECT constraints |
| Earlier / Later results paging | SBB & search.ch let you step timetable forward/back | MEDIUM | API `page` param or re-query with adjusted time; likely v1.x |

### Differentiators (Competitive Advantage)

Features that set the product apart. Align with Core Value.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Fewest-distinct-modes ranking** | THE product thesis — simpler, less stressful journeys automatically | MEDIUM | Compute distinct mode set per connection; sort by (mode-count, then duration). Fixed formula, no slider |
| **"Simplest" recommended badge** on top result | Makes the opinionated ranking legible & trustworthy (Citymapper-style labels) | LOW | Badge like "Fewest changes of mode" / "1 mode: all train" on rank-1 card |
| **Distinct-mode count as a first-class summary stat** | Users see *why* this route ranks first ("🚆 only" vs "🚆🚌🚊") | LOW | Render the distinct mode set as a compact icon group + count on each card |
| **Explain-the-ranking micro-copy** | Trust: users need to understand it's not "fastest"; prevents confusion | LOW | Small "Ranked to use fewest transport types, then shortest time" note near results |
| **Duration delta vs fastest** | Honesty: "simplest route costs you +6 min" builds trust in the tradeoff | MEDIUM | Compute fastest connection; show delta on non-fastest recommended card |
| Mode-set filter/grouping (e.g. "train-only") | Lets users act on the simplicity idea directly | MEDIUM | Defer; ranking already surfaces this |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| User-facing ranking weight slider | "Let me tune speed vs simplicity" | Contradicts core decision (app decides automatically); adds UI + state complexity; most users won't touch it | Fixed balanced formula; show *why* ranked (badge + duration delta) |
| Ticketing / fares / purchase | "I want to buy the ticket too" | Out of API scope; huge compliance/payment surface; SBB owns this | Link out to SBB; explicitly out of scope |
| Accounts / saved routes / favourites | "Save my commute" | Requires backend + auth; violates stateless design | Defer; consider URL-shareable query params (stateless) later |
| Live map with vehicle tracking | "Show me the bus moving" | Heavy (map lib, tiles, realtime feeds); not in data source | Static leg list; optional simple map v2 |
| Real-time occupancy / disruption alerts | SBB shows it | Explicitly out of scope; realtime feed reliability | Defer; note in PROJECT out-of-scope |
| International / door-to-door addresses | "Plan from my house to Paris" | Data source is Swiss stops, not addresses/geocoding | Station-to-station, Swiss only |
| Multi-language UI at MVP | CH is multilingual | Scope/time; API returns names natively | English MVP; i18n later (PROJECT: "later decision") |
| Auto-refresh / polling results | "Keep it live" | Rate-limit risk on a keyless public API | Manual refresh button |

## Feature Dependencies

```
Autocomplete (/v1/locations)
    └──requires──> Debounced input + keyboard nav

Search A→B (/v1/connections)
    └──requires──> From + To resolved (autocomplete or raw text)
    └──requires──> Date/time + leave/arrive params
    └──enables──> Ranked results list
                      └──requires──> Fewest-modes ranking (distinct-mode compute per connection)
                            └──enables──> "Simplest" badge + distinct-mode summary
                                  └──enhanced-by──> Duration delta vs fastest
                      └──enables──> Expandable legs (sections[])
                            └──requires──> Walking-segment detection
                            └──enhanced-by──> Platform/track display, mode icons/colors

From/To swap ──enhances──> Search A→B
Loading / Empty / Error states ──wrap──> every API call
```

### Dependency Notes

- **Ranking requires connection results with per-leg modes:** distinct-mode count is derived from `sections[].journey.category`; the ranking layer is pure client-side post-processing — no extra API calls.
- **"Simplest" badge requires the ranking:** it labels rank-1; and the duration-delta enhancement requires also computing the fastest connection from the same result set (free, same data).
- **Autocomplete is independent of search** but strongly expected before search feels usable; both hit different endpoints and can be built in parallel.
- **Error/loading/empty states wrap all fetches** — build the fetch/state pattern once (a typed `useConnections` hook) and reuse for locations + connections.

## MVP Definition

### Launch With (v1)

Minimum viable product — validates the "simpler journey" thesis.

- [ ] From / To inputs with **station autocomplete** (`/v1/locations`) — core input; unusable without it in CH
- [ ] From/To **swap** button — trivial, high daily value
- [ ] **Date + time** picker defaulting to now — required to plan
- [ ] **Leave-at / Arrive-by** toggle — explicit project requirement
- [ ] **Search A→B** via `/v1/connections` — the product
- [ ] **Fewest-distinct-modes ranking** with duration tiebreaker — the differentiator; without it we're a worse SBB
- [ ] **Ranked results list**, best first, with dep/arr, duration, # changes, **mode icons**, and **distinct-mode summary** — scannable comparison
- [ ] **"Simplest" recommended badge** on rank-1 — makes the ranking legible (cheap, high trust value)
- [ ] **Expandable legs** (sections): per-leg line/mode, stops, times, **walking segments**, **platform when present** — trust the route
- [ ] **Loading / empty / no-results / error** states — explicit project requirement; API reliability is a named constraint
- [ ] **Input validation** (both fields required, from≠to) — prevents dead ends
- [ ] **Responsive** layout — phone is the primary device

### Add After Validation (v1.x)

- [ ] **Earlier / Later** paging of timetable results — expected but not blocking first validation
- [ ] **Duration delta vs fastest** on recommended card — strengthens trust once core proven
- [ ] **Explain-the-ranking** micro-copy / info tooltip — refine wording after seeing user confusion
- [ ] **Mode color-coding polish** (full SBB-like category palette) — start with icons + basic colors, refine later
- [ ] **URL-shareable query** (stateless deep link) — enables "send me this route" without accounts
- [ ] **Recent searches** (localStorage, still no backend) — convenience without auth

### Future Consideration (v2+)

- [ ] Simple map view of the route — heavy dependency, defer until value proven
- [ ] Multi-language UI (DE/FR/IT/EN) — CH-appropriate but scope-heavy; PROJECT marks as later
- [ ] Realtime/disruption/occupancy — explicitly out of scope in PROJECT
- [ ] Accessibility deep pass (full WCAG audit, screen-reader-optimized leg reading) — bake basics into MVP (labels, focus, contrast, keyboard) but full audit later
- [ ] Mode-set filters ("train only") — ranking already surfaces this; add if users ask

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Station autocomplete | HIGH | MEDIUM | P1 |
| Search A→B (connections) | HIGH | MEDIUM | P1 |
| Fewest-modes ranking | HIGH | MEDIUM | P1 |
| Ranked list + summary (time/duration/changes/icons) | HIGH | MEDIUM | P1 |
| Leave-at / Arrive-by + date/time | HIGH | MEDIUM | P1 |
| Expandable legs + walking segments | HIGH | MEDIUM | P1 |
| "Simplest" badge on rank-1 | HIGH | LOW | P1 |
| From/To swap | MEDIUM | LOW | P1 |
| Loading/empty/error states | HIGH | MEDIUM | P1 |
| Platform/track display | MEDIUM | LOW | P1 |
| Input validation | MEDIUM | LOW | P1 |
| Responsive layout | HIGH | MEDIUM | P1 |
| Earlier/Later paging | MEDIUM | MEDIUM | P2 |
| Duration delta vs fastest | MEDIUM | MEDIUM | P2 |
| Ranking explanation copy | MEDIUM | LOW | P2 |
| URL-shareable deep link | MEDIUM | LOW | P2 |
| Recent searches (localStorage) | MEDIUM | LOW | P2 |
| Map view | MEDIUM | HIGH | P3 |
| Multi-language UI | MEDIUM | HIGH | P3 |
| Realtime/occupancy | LOW (out of scope) | HIGH | P3 |

## Competitor Feature Analysis

| Feature | SBB Mobile / search.ch | Google Maps transit | Citymapper | Our Approach |
|---------|------------------------|---------------------|------------|--------------|
| Autocomplete | Excellent, station-typed, umlaut-tolerant | Address + POI + station | Station + POI | Station-only via `/v1/locations`, debounced, umlaut+ASCII tolerant |
| From/To swap | Yes | Yes (↕) | Yes | Yes, swap + re-query |
| Time mode | Depart / Arrive (SBB), now default | Depart / Arrive / Last | Depart / Arrive | Leave-at / Arrive-by toggle, now default |
| Result ranking | Fastest / earliest first | Fastest, fewest transfers options | **Opinionated labels** (simplest, rain-safe…) | **Fewest distinct modes**, duration tiebreaker + badge |
| Leg detail | Full, with Gleis/platform | Full, with steps | Full, playful | Expandable sections incl. walk + platform |
| Mode icons/colors | SBB category palette | Google mode colors | Bold branded colors | Category→icon+color map |
| Platform/track | Prominent (Swiss must-have) | Sometimes | Rarely | Show when API provides it |
| Walking segments | Yes | Yes, prominent | Yes, minimized routes | Show as distinct walk sections |
| Changes count | Yes | Yes | Yes | Yes, plus distinct-mode count |
| Accounts/saved | Yes | Yes | Yes | No (stateless); later localStorage/URL |
| Map | Yes | Map-first | Map-first | Deferred (v2) |

## Autocomplete UX Specifics (design notes for build)

- Debounce input ~200–300ms; cancel in-flight requests on new keystroke.
- Minimum 2 chars before querying `/v1/locations?query=`.
- Full keyboard support: ↑/↓ to move, Enter to select, Esc to dismiss; ARIA `combobox`/`listbox` roles for accessibility.
- Show a loading indicator inside the dropdown; handle "no matches".
- Tolerate ASCII fallback (user types "Zurich" without umlaut → still match "Zürich HB").
- Store the selected location's canonical name/id, not just the raw string, for a clean `/v1/connections` query.

## Surfacing the "Fewest Distinct Modes" Ranking (the key UX problem)

Because users implicitly expect *fastest-first* (SBB/Google), an unlabeled re-ranking will feel "wrong/buggy." Mitigations, in priority order:

1. **Badge the recommendation** — rank-1 card gets a clear label, e.g. "Simplest — 1 transport type (train)" or "Fewest mode changes". (P1, cheap)
2. **Show the distinct-mode set visually** — a compact icon group (🚆 vs 🚆🚌🚊) with the count is the fastest way to convey *why*. (P1)
3. **One-line explanation** near the result list: "Ranked to use the fewest different transport types, then the shortest time." (P2)
4. **Duration delta vs fastest** on the recommended card: "Simplest route · +6 min vs fastest" — turns a hidden tradeoff into an honest, trust-building signal. (P2)
5. Keep the fixed formula: **primary sort = distinct-mode count, secondary = total duration**. No slider (anti-feature).

## Sources

- SBB Mobile / SBB.ch Fahrplan (product behavior; Swiss platform/Gleis conventions, Depart/Arrive) — HIGH confidence, widely-used reference product
- search.ch Fahrplan (autocomplete density, leg breakdown, earlier/later paging) — HIGH
- Google Maps transit (from/to swap, Depart/Arrive/Last, walking prominence, multi-option) — HIGH
- Citymapper (opinionated route labeling as model for surfacing our ranking) — HIGH
- transport.opendata.ch API docs — endpoints `/v1/locations`, `/v1/connections` with `sections[]`, `transfers`, `platform`, `category`, `isArrivalTime` — MEDIUM (confirm exact field names/nullability against live responses during build)

---
*Feature research for: Swiss multimodal public-transport journey planner (SwissRoute)*
*Researched: 2026-07-07*
