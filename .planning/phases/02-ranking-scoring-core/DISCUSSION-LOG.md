# Phase 2 — Discussion Log

**Date:** 2026-07-07
**Mode:** discuss (default)

## Gray areas resolved

1. **Duration guardrail (scoring formula)** — Fewer distinct types wins, but a
   more-complex option overtakes a simpler one only if it saves **>10 min per extra
   type**. Locked as linear score `10·distinctTypes + durationMinutes` (lower wins).
   Tiebreak: fewer transfers → earlier arrival. Score is **internal only**.

2. **Mode taxonomy** — Rider-intuitive set: TRAIN, BUS, TRAM, BOAT, CABLE, OTHER.
   Rail subtypes → TRAIN; cable car/funicular/gondola/chairlift → CABLE. Derived from
   `section.journey.category`.

3. **Duration source** — `from.departureTimestamp → to.arrivalTimestamp` via
   `computeDurationMinutes`; string fallback only if a timestamp is null.

4. **Unknown/edge categories** — Unknown → OTHER, counts as one distinct type.

## Additional decisions raised by the user

5. **WALK parts** — Must be shown to the user. Walk stays excluded from the score but
   is **preserved and tagged WALK** (with real duration) in the engine output for
   display.

6. **User-facing output** — Show real travel time, not the score. Engine returns the
   best trip highlighted + the others as alternatives; all with real walking segments.

7. **±12h browsable window (SBB-style)** — Show trips 12h before and 12h after the
   requested time. One **global best** across the whole window is highlighted;
   alternatives listed **chronologically**. → Logged as **RESULT-05** (new v1 req);
   fetching/pagination needs its own data-layer phase (TBD). Engine output contract
   (`{ best, all }`) supports it.

8. **Master-detail layout** — Trip list on the left; clicking a trip opens a detail
   box on the right with the full breakdown. → Logged as **RESULT-04** (new v1 req,
   Phase 4). Engine carries a complete per-trip breakdown to power it.

## Outcome
- Wrote `02-CONTEXT.md`.
- Added RESULT-04 and RESULT-05 to `REQUIREMENTS.md` (+ traceability, coverage).
