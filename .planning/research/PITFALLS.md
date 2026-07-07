# Pitfalls Research

**Domain:** Swiss multimodal public-transport route-finder (React+TS+Vite SPA, no backend, calling transport.opendata.ch directly)
**Researched:** 2026-07-07
**Confidence:** HIGH (core API behaviour verified live against the production API on 2026-07-07; rate-limit numbers are MEDIUM — documented but not tested to failure)

> Verification note: Facts marked **[verified]** were confirmed by direct live calls to
> `https://transport.opendata.ch/v1/*` during this research. Facts marked **[documented]**
> come from the project's own API docs / community knowledge and were not stress-tested.

## Critical Pitfalls

### Pitfall 1: Non-standard duration format silently mis-parsed

**What goes wrong:**
The `duration` field on a connection is **not** ISO 8601 and **not** plain seconds. It is
the string `"00d01:55:00"` meaning `<days>d<hh>:<mm>:<ss>`. **[verified]** Teams that do
`Number(duration)`, `parseInt`, or feed it to `new Date()` get `NaN` or garbage, which then
poisons the ranking tiebreaker (duration) and the displayed total time.

**Why it happens:**
The format looks close enough to a time that developers assume a standard parser will work,
and it "works" for the display string while being useless as a sortable number.

**How to avoid:**
Do **not** rely on `duration`. Compute duration yourself from the numeric epoch fields:
`to.arrivalTimestamp - from.departureTimestamp` (both are Unix seconds **[verified]**). If you
must use the string, parse it with an explicit regex `^(\d+)d(\d{2}):(\d{2}):(\d{2})$` and
convert to seconds. Keep duration as a number internally; only format for display.

**Warning signs:**
`NaN` in sort order, connections that tie when they shouldn't, overnight trips showing
negative or tiny durations.

**Phase to address:** API client / data-model phase (typed response mapping).

---

### Pitfall 2: "Distinct transport type" classification is under-specified by the API

**What goes wrong:**
The core product feature — rank by *fewest distinct transport types* — depends on collapsing
each leg to a mode. But the API's per-leg `journey.category` is a fine-grained HAFAS code
(`EC`, `IC`, `IR`, `RE`, `R`, `S`, `B`, `T`, `BAT`, `GB`, `FUN`…) **[verified: saw `EC`, `S`, `B`]**,
and `categoryCode` was **empty** in every response we inspected **[verified]**. If you treat
each raw category as a distinct "type", an all-rail trip of `IC → IR → S` counts as **3 types**
when the user considers it **1 type (train)**, wrecking the whole ranking premise.

**Why it happens:**
Developers map "category" 1:1 to "mode" without a normalization layer, and `categoryCode`
looks like the canonical field but is unreliable/blank.

**How to avoid:**
Build an explicit **category → mode** lookup table and rank on the normalized mode, not the raw
category. Suggested grouping:
- **train**: `IC, ICE, EC, IR, RE, R, S, SN, TGV, TER, RJ, RJX, EN, NJ, PE, VAE` (all rail)
- **bus**: `B, BUS, NFB, EXB, RUB, KB` and **PostBus** (operator `PostAuto`/`PAG` — still category bus)
- **tram**: `T, TRAM`
- **boat**: `BAT` (Schiff)
- **cable/mountain**: `GB` (gondola), `PB` (aerial cableway), `FUN`/`STB` (funicular), `CC`
- **walk**: sections with `walk` set (see Pitfall 3)
Treat the mapping as data (easy to extend) and default any *unknown* category to its own mode
plus a console warning so new codes surface instead of silently mis-ranking.

**Warning signs:**
An obviously all-train connection ranked worse than a train+bus one; unit tests for ranking
that only use one category.

**Phase to address:** Ranking / classification phase (needs a dedicated mode-normalization module).

---

### Pitfall 3: Walking legs and empty "placeholder" sections corrupt the mode count

**What goes wrong:**
The API frequently emits `walk` sections, and it can emit a **leading walk section with an
empty/null `duration` and no `journey`** **[verified: first section `WALK dur=` empty]**. If
"walk" is counted as a transport type, every transfer trip gains a phantom mode; if empty
placeholder sections are counted as legs, transfer/leg counts are wrong.

**Why it happens:**
Naive code iterates `sections` and treats anything non-journey as a walk, or counts every
section as a leg without checking `walk.duration`.

**How to avoid:**
Decide the product rule explicitly: **walking is not a "transport type"** for the fewest-modes
score (it's an unavoidable connector), but a walk leg *should* still be shown in the expanded
detail. Filter out sections where `journey` is null **and** `walk.duration` is null/0 before
counting modes or legs. Count distinct modes only from sections with a real `journey`.

**Warning signs:**
Trips where "modes" count is one higher than a human would say; a spurious 0-minute walk
appearing at the start/end of every itinerary.

**Phase to address:** Ranking / classification phase.

---

### Pitfall 4: Timezone / DST mishandling for Europe/Zurich

**What goes wrong:**
Timestamps come back as ISO strings with an explicit offset like `2026-07-07T15:33:00+0200`
**[verified]** — note the offset has **no colon** (`+0200`, not `+02:00`), which some strict
parsers reject. If the app builds request `date`/`time` from the browser's local clock, a user
in a different timezone (or a CI runner in UTC) gets journeys for the wrong wall-clock moment,
and around the DST switch (late March / late October, when Switzerland flips CET↔CEST) an hour
can be dropped or doubled.

**Why it happens:**
Assuming the browser is in Swiss time; concatenating date+time strings without a timezone;
using `new Date(isoString)` and relying on the local offset.

**How to avoid:**
Always treat the journey clock as **Europe/Zurich**, independent of the browser. Send `date`
(`YYYY-MM-DD`) and `time` (`HH:MM`) as the API expects **[verified format]**. For parsing
returned times, prefer the numeric `*Timestamp` epoch fields, or a tz-aware library
(`date-fns-tz`/`Luxon`) pinned to `Europe/Zurich`; if hand-parsing the offset string, normalize
`+0200` → `+02:00` first. Add explicit tests at a DST boundary.

**Warning signs:**
Off-by-one-hour departures; tests that pass locally but fail in UTC CI; broken results only
in late March/October.

**Phase to address:** API client + date/time input phase.

---

### Pitfall 5: Ranking collapses to a degenerate "1 mode, absurd duration" result

**What goes wrong:**
Because the primary objective is *minimize distinct modes*, a strict lexicographic sort
(modes first, duration only as tiebreaker) will happily surface a single-mode itinerary that
takes 5 hours over a 1h10 two-mode itinerary. Users perceive the "recommended" pick as broken.

**Why it happens:**
Interpreting "duration as tiebreaker" literally as *only* break exact ties, so duration has
almost no influence unless mode counts are equal.

**How to avoid:**
Use a **blended score with a duration guardrail**, not pure lexicographic ordering. Options:
(a) score = `modeCount * W + durationMinutes`, choosing `W` so a saved mode is worth a bounded
time budget (e.g. ~30–45 min); (b) hard cap: never rank a lower-mode option above a
higher-mode one if it is more than X% / Y minutes slower. Also **cap the candidate pool** — the
API returns only a handful of connections per call, so ranking is over a small set; request a
few extra (`limit`) and optionally page with `page`/earlier-later to widen choices. Make the
weight a single named constant so it's tunable without touching logic. Document the chosen rule
so testers know the intended behaviour.

**Warning signs:**
QA reports the "best" route is much slower; the top result changes wildly for tiny input
changes; user complaints that it "picks silly routes".

**Phase to address:** Ranking phase (this is the product's core algorithm — highest-risk phase).

---

### Pitfall 6: Autocomplete race conditions and stale connection results

**What goes wrong:**
Two async hazards: (1) `/v1/locations` autocomplete fired on each keystroke — a slow response
for `"Ber"` can arrive **after** the response for `"Bern"` and overwrite the dropdown with
stale suggestions; (2) rapid re-searches (user tweaks time, toggles Leave/Arrive) can render an
older `/v1/connections` response over a newer one.

**Why it happens:**
No request sequencing/cancellation; responses assumed to arrive in request order.

**How to avoid:**
Debounce autocomplete (~250–300 ms). **Cancel superseded requests** with `AbortController`, or
tag each request with a monotonic sequence id / query string and drop any response that isn't
the latest. A data-fetching layer (TanStack Query / SWR) gives request keying, cancellation,
and dedupe for free. Show a loading state tied to the *current* query only.

**Warning signs:**
Dropdown briefly shows suggestions for the wrong prefix; results from a previous search
overwrite newer ones; flicker between two result sets.

**Phase to address:** Search UI / autocomplete phase.

---

### Pitfall 7: Passing station name strings instead of stable IDs (ambiguity)

**What goes wrong:**
Many stops share prefixes/names: querying `Bern` returns `Bern` (main station, id `8507000`),
`Bern, Bahnhof` (a tram stop, id `8576646`), `Bern Wankdorf`, etc.; `Brugg` returns 7+
`Brugg AG, …` stops plus an unrelated Austrian `Höchst, Brugg` **[verified]**. If you send the
raw typed string to `/v1/connections`, the API's own disambiguation may pick a different stop
than the user meant, or resolve to nothing.

**Why it happens:**
Convenience — the connections endpoint accepts free-text `from`/`to`, so devs skip binding to a
selected suggestion.

**How to avoid:**
Make the user **select a suggestion** from `/v1/locations`, then send that station's stable `id`
(UIC/DiDok number) — or at least the exact canonical `name` — to `/v1/connections`. Keep the
selected station object in state; never send half-typed free text. Handle the case where the
user types and hits search without selecting (resolve via locations first, or use the top match
and show which station was used).

**Warning signs:**
Journeys starting from a surprising nearby stop; different results for the same visible text.

**Phase to address:** Search UI + API client phase.

---

### Pitfall 8: Assuming responses are always populated — empty results are not errors

**What goes wrong:**
`same → same` station returns `connections: []` (empty, **HTTP 200**, no error) **[verified]**;
an unresolvable place returns `from: null` and `connections: []` (again 200) **[verified]**;
overnight/last-departure searches can also legitimately return nothing. Code that assumes
`connections[0]` exists throws; code that shows a generic "error" confuses users who actually
entered valid-but-empty queries.

**Why it happens:**
Success is equated with "HTTP 200 + non-empty array"; the null-resolution case isn't handled.

**How to avoid:**
Branch on three states explicitly: **resolved-with-results**, **resolved-but-no-connections**
(show "No connection found — try a different time" and detect same-from-to before calling),
and **unresolved input** (`from`/`to` null → "We couldn't find that stop"). Validate `from !== to`
client-side. Guard all array access.

**Warning signs:**
Uncaught `cannot read properties of undefined`; users told "error" when the route is simply
empty; blank screen for identical start/destination.

**Phase to address:** Error/empty-state handling phase (a listed requirement).

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Use `duration` string directly for display | No parsing code | Unsortable; breaks tiebreaker; wrong overnight totals | Never for ranking; OK for a raw display fallback only |
| Hard-code category→mode inline in the sort | Fast to write | Every new HAFAS code (RJX, VAE…) silently mis-ranks | Never — make it a data table |
| Send typed free-text to `/v1/connections` | Skip suggestion binding | Wrong-stop journeys, ambiguity bugs | MVP prototype only, with a visible "using: <station>" label |
| Pure lexicographic modes-then-duration sort | Trivial | Degenerate slow single-mode picks (Pitfall 5) | Never for the recommended pick |
| Call live API in tests | Real data | Flaky, rate-limited, non-deterministic CI | Never in unit/CI; a small opt-in smoke test only |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| transport.opendata.ch `/v1/connections` | Assuming CORS needs a proxy | CORS is open: `Access-Control-Allow-Origin: *` **[verified]** — call directly from the browser, no backend/proxy needed |
| "Arrive by" toggle | Building a custom param or reversing from/to | Pass `isArrivalTime=1` (0/omit = depart-at) **[verified: arrive-by 18:00 → arrives 17:58]** |
| Rate limits | Firing a request per keystroke with no debounce | Documented limit ~**1000 req/day per IP** and a few req/sec **[documented]**; debounce, cancel, and cache locations/connections to stay well under. No rate-limit headers are returned **[verified]**, so you can't rely on the server telling you |
| Throttling / 429 | Assuming 200 always | Handle 429 + 5xx with backoff and a user-facing "service busy, retrying" state; the API also has occasional downtime (community-run) |
| `products` summary array | Parsing `products` (e.g. `["S24","76","S10"]`) to derive modes | It mixes category+line and drops the `B`/`T` prefix on some entries **[verified: bus shown as `76`]** — derive modes from per-section `journey.category`, not `products` |
| Per-leg detail | Expecting a documented, stable schema | `categoryCode` is often empty **[verified]**; several fields are undocumented/nullable — treat every field as optional in TS types and default defensively |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Autocomplete request storm | Sluggish typing, dropdown flicker, nearing daily quota | Debounce ≥250 ms, cache by query, cancel stale | Immediately on fast typers; quota risk within a session |
| Re-fetching on every minor re-render | Duplicate network calls, quota burn | Cache/dedupe with a query lib keyed on inputs | As soon as state churns |
| Re-ranking on every render | Jank on result interaction | Memoize the sorted list on `[connections, weights]` | Noticeable with expand/collapse interactions |
| No client cache of identical searches | Repeated identical calls waste quota | Short-lived in-memory cache keyed on from/to/date/time/isArrivalTime | Heavy back-and-forth tweaking |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Injecting user text into URLs unencoded | Broken/garbage queries, potential request-splitting | `encodeURIComponent` all query params (station names contain spaces, commas, umlauts) |
| Rendering API strings as HTML | XSS if any field is attacker-influenced | Render as text (React escapes by default); never `dangerouslySetInnerHTML` for API fields |
| Trusting an unpinned/third-party proxy | MITM of journey data | None needed — call the official HTTPS endpoint directly (CORS is open) |
| Leaking nothing but still over-calling | IP quota exhaustion → app-wide outage | Debounce/cache; treat quota as a shared, precious resource |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| No feedback that "recommended" means fewest-modes, not fastest | User thinks the app is wrong when top result is slower | Label the ranking intent ("Simplest journey") and show mode count + duration on each card |
| Leave/Arrive toggle ambiguity | User unsure if time is depart or arrive | Explicit labelled toggle; echo "Departing after 09:00" / "Arriving by 18:00" near results |
| Dropdown shows stale prefix suggestions | Wrong station selected | Cancel stale autocomplete requests (Pitfall 6) |
| Empty result shown as an error | Confusion on valid but empty searches | Distinct empty-state copy vs error copy (Pitfall 8) |
| Overnight/next-day journeys look wrong | User distrusts times crossing midnight | Show date on each leg when it differs from the search date; compute duration from timestamps |
| Same-name stops indistinguishable in dropdown | Picks wrong stop | Show the disambiguating suffix/region (`Brugg AG, Bahnhof`) and stop type icon |

## "Looks Done But Isn't" Checklist

- [ ] **Duration/ranking:** Often uses the `duration` string — verify sort uses numeric timestamp-derived seconds, not `"00d01:55:00"`.
- [ ] **Mode counting:** Often counts raw categories — verify `IC+IR+S` collapses to 1 "train" and walk legs are excluded from the mode count.
- [ ] **Arrive-by:** Often only implements depart-at — verify `isArrivalTime=1` path returns arrival-constrained results and the UI reflects it.
- [ ] **DST/timezone:** Often only tested in local summer time — verify a late-October boundary case and a UTC-CI run.
- [ ] **Empty vs error states:** Often one generic message — verify same-station, unresolved-stop, and no-connection each have correct distinct handling.
- [ ] **Autocomplete:** Often "works" on slow typing — verify fast typing + slow network doesn't show stale suggestions (cancellation in place).
- [ ] **Encoding:** Verify umlaut/space/comma station names (`Zürich HB`, `Bern, Bahnhof`) round-trip correctly.
- [ ] **Unknown category fallback:** Verify a never-before-seen category doesn't crash and is visibly flagged rather than silently mis-ranked.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Degenerate ranking (Pitfall 5) | LOW | Introduce blended score/guardrail constant; add regression tests with a slow-single-mode fixture |
| Mode mis-classification (Pitfall 2/3) | LOW–MEDIUM | Extract a `categoryToMode` table + walk filter; re-run ranking tests |
| Duration parse bug (Pitfall 1) | LOW | Switch to timestamp math in one mapping function |
| Quota exhaustion / 429 | MEDIUM | Add debounce + cache + backoff; wait out the daily window; consider a lightweight cache/proxy only if quota becomes a real constraint |
| Timezone/DST bug (Pitfall 4) | MEDIUM | Pin all journey-time handling to Europe/Zurich; add boundary tests; audit every `new Date()` |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Duration format mis-parse (1) | API client / data model | Unit test: `duration` string never used in sort; timestamp math verified |
| Distinct-mode classification (2) | Ranking / classification | Test: `IC→IR→S` = 1 mode; unknown category flagged |
| Walk/placeholder legs (3) | Ranking / classification | Test: leading empty walk excluded from mode & transfer counts |
| Timezone / DST (4) | API client + date/time input | Test at DST boundary; CI in UTC passes |
| Degenerate ranking (5) | Ranking (core algorithm) | Test: slow single-mode does not out-rank fast two-mode beyond guardrail |
| Autocomplete/stale results (6) | Search UI / autocomplete | Test: out-of-order responses don't render stale data (AbortController) |
| Name vs ID ambiguity (7) | Search UI + API client | Manual + test: selected suggestion's id/name is what's queried |
| Empty ≠ error (8) | Error/empty-state handling | Test: same-station, unresolved, no-connection each show correct UI |

## Sources

- **transport.opendata.ch production API — live verification (2026-07-07)**: `/v1/connections` and `/v1/locations` responses inspected directly for CORS header (`Access-Control-Allow-Origin: *`), datetime/offset format, `duration` string format, section/`journey.category`/`categoryCode` fields, walk-section shape, `isArrivalTime=1` behaviour, same-station/unresolved/empty handling, and station-name ambiguity. — **HIGH confidence** (direct observation)
- transport.opendata.ch official API docs (`/docs.html`) — endpoints, params (`isArrivalTime`, `date`, `time`, `limit`, `page`), documented rate limit (~1000/day/IP). — **MEDIUM** (documented, not stress-tested)
- HAFAS transport category taxonomy (IC/IR/RE/S/B/T/BAT/GB/FUN…) as used by SBB/opendata.ch — community/domain knowledge for the category→mode mapping. — **MEDIUM**
- General SPA data-fetching best practice (AbortController, debounce, TanStack Query/SWR) for race/stale mitigation. — **HIGH** (well-established)

---
*Pitfalls research for: Swiss multimodal public-transport route-finder*
*Researched: 2026-07-07*
