# Phase 2: Ranking / Scoring Core - Context

**Gathered:** 2026-07-07
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase delivers the **pure, React-free ranking engine** (`app/src/lib/scoring/`)
that takes a set of `Connection` objects (from the Phase 1 typed API client) and
returns them ranked by an internal score that prefers the **fewest distinct
transport types**, with travel duration as the blend/tiebreaker.

**In scope:**
- Category → transport-type normalization (data-driven table).
- Distinct-mode counting (walk & empty sections excluded).
- Connection-level duration derivation.
- The internal scoring function + total ordering.
- Output shape that supports "one global best + chronological alternatives" and
  carries a complete per-trip breakdown for the UI.
- Unit tests against the Phase 1 captured fixtures.

**Out of scope (belongs to later phases):**
- Any React/UI code, layout, or rendering.
- The ±12h window **fetching/pagination** (stitching many API calls) — data layer.
- Displaying the score to the user (the score is internal only).
- Autocomplete, search form, resilience/loading states.

</domain>

<decisions>
## Implementation Decisions

### Scoring formula (RANK-01)
- **D-01:** Internal score = **`(10 × distinctTypes) + durationMinutes`**, **lower wins**.
  Each extra distinct transport type "costs" 10 minutes. This means a more-complex
  route only beats a simpler one if it saves **more than 10 minutes per extra type**.
- **D-02:** This satisfies SC4 (a degenerate 1-mode/5-hour route does not outrank a
  2-mode/70-min route). It **supersedes** the α=0.5 batch-normalized formula in
  `ARCHITECTURE.md` — use this absolute-minute model instead.
- **D-03:** Tiebreak order when scores are equal: fewer `transfers`, then earlier
  `arrival` timestamp.
- **D-04:** The score is **internal only** — never shown to the user. The UI displays
  real travel time (duration), not the score.

### Transport-type taxonomy (RANK-02)
- **D-05:** Counted mode classes = **TRAIN, BUS, TRAM, BOAT, CABLE, OTHER**.
- **D-06:** Rail subtypes (IC/IR/S/RE/R/EC/…) all fold to **TRAIN**. Cable car,
  funicular, gondola, and chairlift all fold to a single **CABLE** type.
- **D-07:** Modes derive from `section.journey.category` (HAFAS codes), **not** from
  the unreliable `products` array. Build the category→type map data-driven from the
  fixtures.
- **D-08:** Unknown/unrecognized categories fold into **OTHER**, which **counts as one
  distinct type** like any other mode.
- **D-09:** **WALK** is a **display-only** classification. Walk legs are always
  **excluded** from `distinctTypes` and from the score, but must be **preserved and
  tagged as WALK (with their real duration)** in the engine's output so the UI can
  show them. Effectively a 7th tag that is never counted.

### Duration derivation (RANK-01 blend/tiebreak)
- **D-10:** Connection-level duration = whole-journey span:
  first section's `departure.departureTimestamp` → last section's
  `arrival.arrivalTimestamp`, via Phase 1's `computeDurationMinutes` (epoch seconds).
- **D-11:** Fall back to the connection `duration` string only if a needed timestamp
  is null (`parseDurationString` from Phase 1).

### Output contract
- **D-12:** The engine returns the **full ranked set** as `{ best, all }`:
  - `best` = the single global best trip (lowest score across the whole input set,
    which in production is the ±12h window).
  - `all` = every trip in **chronological order** (earlier → later), with the `best`
    trip flagged. SBB-style: the user scrolls earlier/later but one option is
    highlighted as best. (Two orderings coexist: score picks the winner; chronology
    orders the list.)
- **D-13:** Each ranked result carries a **complete, self-contained breakdown**:
  every section in order, each classified (TRAIN/BUS/TRAM/BOAT/CABLE/OTHER/WALK)
  with real departure/arrival times and durations — enough to power a detail panel
  without re-deriving anything.

### the agent's Discretion
- Exact internal type/interface names and file split within `lib/scoring/`.
- The precise category→type lookup entries (derive data-driven from fixtures; keep
  extensible for unseen HAFAS codes → OTHER).
- Whether `best`/`all` is one function or composed helpers.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Ranking / scoring
- `.planning/ROADMAP.md` §"Phase 2: Ranking / Scoring Core" — goal, RANK-01/02, 4 success criteria (SC4 = duration guardrail).
- `.planning/REQUIREMENTS.md` — RANK-01, RANK-02 (RANK-03 is Phase 4).
- `.planning/research/ARCHITECTURE.md` §scoring/modes (~285–392) — `sectionMode`, `CATEGORY_MAP`, `distinctVehicleTypes`. NOTE: its α=0.5 formula is **superseded** by D-01's absolute-minute model.

### Phase 1 assets to build on
- `app/src/lib/time/duration.ts` — `computeDurationMinutes`, `parseApiDateTime`, `parseDurationString`, `DURATION_UNAVAILABLE`.
- `app/src/api/types.ts` — `Connection` / `Section` / `Journey` Zod types; `section.journey.category` is the mode source.
- `app/src/test/fixtures/*.json` + `app/src/test/msw/handlers.ts` — real captures: all-rail (1 type), mixed-mode (train+bus = 2 types).
- `.planning/phases/01-project-scaffold-typed-api-client/01-VERIFICATION.md` — verified API facts (epoch timestamps, colon-less offset, unreliable `products`).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `computeDurationMinutes(dep, arr)` — directly powers the duration term (D-10).
- Phase 1 Zod types — the engine operates on already-validated `Connection` objects.
- Captured fixtures — offline test data for all-rail, mixed-mode, and walk cases.

### Established Patterns
- Pure `lib/` modules with no React/api imports; TDD (RED→GREEN); Vitest default reporter (the `--reporter=basic` flag is removed in Vitest 4).

### Integration Points
- Consumes `Connection[]` from `app/src/api/connections.ts`.
- Downstream: Phase 4 results UI consumes `{ best, all }` + per-trip breakdown (D-12/D-13); the ±12h data layer (RESULT-05) feeds the window into this engine.

</code_context>

<specifics>
## Specific Ideas

- SBB Swiss app is the UX reference: browsable ±12h window with one highlighted best
  option; master-detail results (list left, detail box right).

</specifics>

<deferred>
## Deferred Ideas

- **RESULT-05 (±12h browsable window)** — NEW v1 requirement added this discussion.
  The **fetching/pagination** to gather ±12h of trips (many stitched
  `datetime` + `isArrivalTime` API calls, backward + forward) belongs to a
  **data-fetching phase** (needs roadmap placement — currently TBD). Phase 2's engine
  only ranks whatever set it is handed but its output contract (D-12) already supports
  the window's "one global best + chronological list" need.
- **RESULT-04 (master-detail UI)** — NEW v1 requirement added this discussion.
  List on the left, detail panel on the right on trip click. Pure UI concern →
  Phase 4 (results UI). Phase 2 enables it via the complete per-trip breakdown (D-13).

</deferred>

---

*Phase: 2-Ranking / Scoring Core*
*Context gathered: 2026-07-07*
