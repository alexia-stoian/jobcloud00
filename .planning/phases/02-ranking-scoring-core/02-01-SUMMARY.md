# Plan 02-01 Summary: Transport-Type Taxonomy

**Status:** Complete
**Requirement:** RANK-02
**Commit:** `feat(scoring): add transport-type taxonomy (modes.ts) for RANK-02`

## What was built

`app/src/lib/scoring/modes.ts` — the data-driven taxonomy foundation:

- `ModeClass` — the six counted classes: `TRAIN | BUS | TRAM | BOAT | CABLE | OTHER` (D-05).
- `SectionTag` — `ModeClass | 'WALK'` (WALK is the 7th, display-only, never counted — D-09).
- `CATEGORY_MODE_MAP` — `Record<string, ModeClass>` keyed by UPPER-CASE HAFAS codes; rail
  subtypes fold to TRAIN, cableway/funicular/gondola codes fold to CABLE (D-06/D-07). No METRO
  class (not in the locked taxonomy).
- `classifySection(section)` — walk detection FIRST (walk truthy OR journey null), then
  category lookup, unknown/blank → OTHER (D-08).
- `countDistinctTypes(connection)` / `extractModes(connection)` — distinct counted modes,
  WALK excluded; order-stable; empty sections → 0/[].

## Verification

- `modes.test.ts` — 14 unit tests pass (table assertions, walk-first classification,
  all-rail = 1 type, train+walk+bus = 2 types, walk-only = 0, unknown → OTHER).
- Purity: imports ONLY the `Connection`/`Section` TYPES — no react, no network.

## For downstream (02-02)

Import `classifySection`, `countDistinctTypes`, and the `ModeClass`/`SectionTag` types.
