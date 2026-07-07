# API Fixtures — real captures from transport.opendata.ch

These are **real captured responses** from the live transport.opendata.ch v1 API
(D-10). They are the shared offline data source for MSW handlers so Phases 2–5 can
test ranking/UI without burning the ~1000/day/IP rate limit (RESIL-02).

All three were captured on **2026-07-07** (Europe/Zurich) via `curl` against the
public API (no key required). Datetime strings use the API's colon-less UTC offset
(e.g. `+0200`); connection timestamps are numeric epoch seconds
(`departureTimestamp`/`arrivalTimestamp`); `categoryCode` is blank as documented.

| Fixture | Endpoint | Params | Notes |
|---------|----------|--------|-------|
| `locations-zuer.json` | `GET /v1/locations` | `query=Zür`, `type=station` | Autocomplete lookup; 10 stations, `Zürich HB` (id `8503000`) first. |
| `connections-all-rail.json` | `GET /v1/connections` | `from=Zürich HB`, `to=Bern`, `limit=4` | All-rail journeys (rail categories incl. `IC`); numeric timestamps present. |
| `connections-mixed-mode.json` | `GET /v1/connections` | `from=Zürich HB`, `to=Lenzerheide, Post`, `limit=4` | Mixed train+bus — first connection has `IC` (train), a walk section, and `B` (PostBus). |

**PROVENANCE: real live captures (2026-07-07).** Not placeholders. Saved verbatim
(no field trimming) so later phases rely on the true API shape. Each fixture is
validated against the 01-02 Zod response schemas in `fixtures.test.ts`
(`safeParse().success === true`), so a schema-violating fixture fails inside Phase 1
rather than surfacing later.

To refresh: re-run the `curl` calls above and overwrite the JSON files, keeping the
capture date in this table current.
