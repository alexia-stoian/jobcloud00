---
phase: 01-project-scaffold-typed-api-client
verified: 2026-07-07T16:18:00Z
status: passed
score: 3/3 success criteria verified (11/11 plan truths verified)
behavior_unverified: 0
overrides_applied: 0
re_verification:
  # No previous VERIFICATION.md — initial verification
requirements_verified:
  - id: RESIL-02
    status: satisfied
    evidence: "queryClient.ts (staleTime 60s, gcTime 5min, refetchOnWindowFocus:false) + cache.test.tsx dedup/control tests + offline MSW fixture handlers"
---

# Phase 01: project-scaffold-typed-api-client Verification Report

**Phase Goal:** Establish a working, typed, rate-limit-aware network seam over transport.opendata.ch (locations + connections) plus a correct duration/time core, so all later phases build on trustworthy data.
**Verified:** 2026-07-07T16:18:00Z
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Roadmap Success Criteria

| # | Success Criterion | Status | Evidence |
|---|-------------------|--------|----------|
| 1 | A location lookup with a partial name ("Zür") returns typed station suggestions, params URL-encoded | ✓ VERIFIED | `locations('Zür')` (locations.ts) delegates to `request()` → `buildUrl` percent-encodes every value. client.test.ts asserts `query=Z%C3%BCr%2C%20Bahnhof`; locations.test.ts asserts `query=Z%C3%BCr` on the wire and returns typed `Station[]`. Real fixture `locations-zuer.json` = 10 stations (Zürich HB id 8503000) confirms live shape. |
| 2 | A connections lookup returns typed journey DTOs whose durations are computed from epoch timestamps (no NaN from "00d01:55:00") | ✓ VERIFIED | `connections()` returns Zod-validated `Connection[]`. `computeDurationMinutes(dep,arr)` (duration.ts) computes `(arr-dep)/60` from numeric epoch seconds — NOT the duration string; NaN sentinel only for null/invalid. 13 duration tests pass incl. overnight + DST-boundary + null. Fixture `connections-all-rail.json` carries numeric departureTimestamp/arrivalTimestamp (1783434720/1783438080). |
| 3 | Repeated identical requests served from cache, keeping usage under daily quota | ✓ VERIFIED | queryClient.ts sets staleTime 60s, gcTime 5min, refetchOnWindowFocus:false. cache.test.tsx: same queryKey → handler called once (dedup); distinct keys → called twice (control). Behavioral test present and passing. |

**Score:** 3/3 success criteria verified

### Observable Truths (PLAN must_haves)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | `npm run dev`/build serves React 19 + Tailwind v4 app | ✓ VERIFIED | `npm run build` succeeds (64 modules, dist/ with CSS+JS). main.tsx uses React 19 createRoot; App.tsx uses Tailwind utility classes; index.css `@import "tailwindcss"`. |
| 2 | `tsc` passes under strict mode, zero errors | ✓ VERIFIED | `npx tsc -b` exits 0. |
| 3 | Two identical TanStack Query reads hit network once (RESIL-02) | ✓ VERIFIED | cache.test.tsx dedup + control both pass. |
| 4 | Vitest + RTL + MSW harness runs, sample test passes | ✓ VERIFIED | 32 tests / 7 files pass; setup.ts exports MSW server with lifecycle hooks. |
| 5 | `locations('Zür')` → URL-encoded GET /v1/locations, typed Station[] | ✓ VERIFIED | locations.ts + locations.test.ts. |
| 6 | `connections(...)` → URL-encoded GET /v1/connections, typed Connection[] | ✓ VERIFIED | connections.ts + connections.test.ts (isArrivalTime forwarded). |
| 7 | Malformed/failed response surfaces typed ApiError, never uncaught throw | ✓ VERIFIED | client.ts maps network/http(+status)/parse; client.test.ts covers all 3 kinds + 429. |
| 8 | No custom headers on GET (avoids CORS preflight) | ✓ VERIFIED | request() uses plain `fetch(url)`; client.test.ts asserts authorization/content-type null. |
| 9 | Duration from epoch, never NaN for valid trip; colon-less offset + Europe/Zurich | ✓ VERIFIED | duration.ts + 13 tests; parseApiDateTime normalizes `+0200`→`+02:00`. |
| 10 | Three real fixtures exist AND each safeParses against 01-02 schemas | ✓ VERIFIED | fixtures.test.ts (3 safeParse tests pass); README documents real 2026-07-07 captures. |
| 11 | MSW handlers serve fixtures for /v1/locations and /v1/connections | ✓ VERIFIED | handlers.ts (opt-in) + handlers.test.ts (3 tests pass); not auto-registered in setup.ts. |

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| app/ scaffold (Vite/React19/TS-strict/Tailwind v4) | ✓ VERIFIED | Builds, type-checks, lints clean. |
| app/src/queryClient.ts | ✓ VERIFIED | Configured QueryClient + DEFAULT_STALE_TIME/GC_TIME. |
| app/src/api/types.ts | ✓ VERIFIED | Zod schemas + z.infer types; nullable/optional per PITFALLS. |
| app/src/api/client.ts | ✓ VERIFIED | ApiError + buildUrl + request. |
| app/src/api/locations.ts, connections.ts | ✓ VERIFIED | Delegate to request(); no direct fetch outside client.ts. |
| app/src/lib/time/duration.ts | ✓ VERIFIED | Pure, imports nothing from api/ or react. |
| app/src/test/fixtures/*.json (3) | ✓ VERIFIED | Real captures, numeric timestamps, IC/B categories. |
| app/src/test/msw/handlers.ts | ✓ VERIFIED | Opt-in handlers serving fixtures. |
| app/src/test/setup.ts | ✓ VERIFIED | MSW server + lifecycle, onUnhandledRequest:'error'. |

### Key Link Verification

| From | To | Via | Status |
|------|----|----|--------|
| main.tsx | queryClient.ts | QueryClientProvider client={queryClient} | ✓ WIRED |
| locations()/connections() | client.ts request() | import + call | ✓ WIRED |
| request() | types.ts schemas | schema.safeParse → ApiError('parse') | ✓ WIRED |
| fixtures.test.ts | api/types.ts | imports Locations/ConnectionsResponseSchema, safeParse | ✓ WIRED |
| handlers.ts | fixtures | JSON imports served via http.get | ✓ WIRED |
| duration.ts | api/ | (deliberately NONE — primitive-based core) | ✓ VERIFIED (isolation intact) |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Type-check strict | `npx tsc -b` | exit 0 | ✓ PASS |
| Full test suite | `npx vitest run` | 32/32 pass, 7 files | ✓ PASS |
| Lint | `npm run lint` | exit 0 | ✓ PASS |
| Production build | `npm run build` | dist/ produced, exit 0 | ✓ PASS |
| Fixture data shape | node inspect | epoch ts present; cats [IC] and [IC,null,B] | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| RESIL-02 | 01-01, 01-02, 01-03 | Respect API rate limit (caching) | ✓ SATISFIED | QueryClient cache config + cache.test.tsx + offline MSW fixtures. |

No orphaned requirements: REQUIREMENTS.md maps only RESIL-02 to Phase 1, and every plan declares it.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| duration.test.ts | 67 | "placeholder" in test name | ℹ️ Info | False positive — describes em-dash display for NaN sentinel; not a stub/debt marker. |

No TODO/FIXME/XXX/TBD/HACK debt markers in source. No stubs (App.tsx is a deliberate Phase-1 placeholder shell, explicitly in scope per plan; no search UI expected this phase).

### Human Verification Required

None. The one human checkpoint this phase required — Task 4 (01-03) blocking confirmation that fixtures are real live captures — was already completed and approved (2026-07-07, recorded in 01-03-SUMMARY.md coverage D4). Live-API browser integration is intentionally out of scope for Phase 1 (offline-first to protect the ~1000/day quota); the typed seam is exercised end-to-end via MSW and the real captured fixtures confirm the live shape.

### Gaps Summary

No gaps. The phase goal is achieved: a typed, Zod-validated, rate-limit-aware network seam (locations + connections) surfacing all failures as ApiError with URL-encoded params and no custom GET headers, plus a pure epoch-based duration/time core that never yields NaN for valid trips and handles the colon-less offset. All three roadmap success criteria and all 11 plan truths verify against the codebase; tsc, lint, build, and 32 tests all pass.

---

_Verified: 2026-07-07T16:18:00Z_
_Verifier: the agent (gsd-verifier)_
