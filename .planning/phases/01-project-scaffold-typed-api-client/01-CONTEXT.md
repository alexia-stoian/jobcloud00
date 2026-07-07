# Phase 1: Project Scaffold + Typed API Client - Context

**Gathered:** 2026-07-07
**Status:** Ready for planning

<domain>
## Phase Boundary

Establish a working, typed, rate-limit-aware network seam over
`transport.opendata.ch` (locations + connections endpoints) plus a correct
duration/time core, so all later phases build on trustworthy data. This phase
delivers the project scaffold (Vite + React 19 + TypeScript strict + Tailwind
v4 + TanStack Query), the typed API client with Zod DTO schemas and a typed
`ApiError`, the duration/timestamp parsing core, and captured real-API test
fixtures wired through MSW.

This phase does NOT include any user-facing search UI, ranking/scoring logic, or
results rendering — those are Phases 2–5.

</domain>

<decisions>
## Implementation Decisions

### Repository Layout
- **D-01:** The Vite app lives in a dedicated `app/` subfolder at the repo root, keeping application code cleanly separated from `.planning/` and `.github/`. All app config (package.json, vite.config, tsconfig, tailwind config) lives under `app/`.

### Tooling
- **D-02:** Package manager is **npm** (zero setup, already available, simplest for a solo project). Use `package-lock.json`.
- **D-03:** Styling is **Tailwind CSS v4** (research-backed; set up in the scaffold now so later UI phases build responsive UI fast).
- **D-04:** Build tool is **Vite**; framework **React 19**; **TypeScript in strict mode**; server-state via **TanStack Query v5**.

### API Client
- **D-05:** Data source is `transport.opendata.ch` (`/v1/locations`, `/v1/connections`) — called directly from the browser (open CORS, no key). No backend, no proxy.
- **D-06:** Response DTOs are validated with hand-written **Zod** schemas covering only consumed fields (`z.infer` for types). No client codegen.
- **D-07:** Failures surface as a typed **`ApiError`** rather than throwing raw/uncaught errors; malformed responses (Zod parse failures) also map to `ApiError`.
- **D-08:** All query params are URL-encoded. No custom headers on GET calls (avoids CORS preflight). Requests are rate-limit-aware: TanStack Query caching + `staleTime` to dedupe/serve repeats from cache and stay under the ~1000/day quota.

### Time Core
- **D-09:** Journey durations are computed from the numeric epoch `*Timestamp` fields, NOT parsed from the non-standard `"00d01:55:00"` duration string. Time handling is pinned to Europe/Zurich; the ISO datetimes returned use a colon-less offset (`+0200`) and must parse correctly.

### Testing / Fixtures
- **D-10:** Phase 1 captures **real sample API responses** (from live `/v1/locations` and `/v1/connections` calls) saved as fixtures and served via **MSW**, so later phases can test ranking/UI offline without burning API quota. Test runner is **Vitest** + React Testing Library.

### the agent's Discretion
- Exact internal folder structure under `app/src/` (e.g. `api/`, `lib/time/`, `test/`), file naming, and the precise shape of the Zod schemas — follow the research ARCHITECTURE.md seam (`api/` is the only place `fetch` + raw DTOs live; `lib/` is pure and React-free).
- Which specific station/route to use when capturing fixtures (pick representative multimodal examples, e.g. a rail-only and a mixed train+bus journey).
- Vite/Tailwind v4 config specifics and any dev-server settings.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project intent & scope
- `.planning/PROJECT.md` — Product vision, core value, constraints, locked decisions.
- `.planning/REQUIREMENTS.md` — v1 requirements; this phase covers **RESIL-02** (request-shaping: caching + debounce foundation).
- `.planning/ROADMAP.md` §"Phase 1" — Goal, success criteria, and provisional plan breakdown (01-01, 01-02, 01-03).

### Research (verified live against the API on 2026-07-07)
- `.planning/research/STACK.md` — Library choices + versions; CORS + rate-limit facts; "don'ts".
- `.planning/research/ARCHITECTURE.md` — Layer boundaries (`api/` vs `lib/` vs features), verified API response shapes, Connection/Section modeling.
- `.planning/research/PITFALLS.md` — Duration-from-timestamp math, timezone pinning, empty-vs-error responses, defensive optional typing, rate-limit handling.
- `.planning/research/SUMMARY.md` — Consolidated findings and phase sequencing.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None yet — this is the first phase of a greenfield project. The `app/` directory does not exist yet and will be scaffolded in this phase.

### Established Patterns
- None in application code. The GSD `.planning/` and `.github/` structure already exists at the repo root and must remain untouched by the scaffold (app code goes in `app/`).

### Integration Points
- The API client + time core built here are consumed by Phase 2 (scoring core reads typed Connection DTOs) and Phases 3–4 (UI hooks call `locations()` / `connections()` via TanStack Query).

</code_context>

<specifics>
## Specific Ideas

- Keep the domain core (`lib/`) pure and React-free so it is trivially unit-testable and reusable by the Phase 2 scoring engine.
- Capture at least two representative connection fixtures: one all-rail (IC→IR→S) and one mixed-mode (e.g. train + bus), to exercise later mode-classification logic.

</specifics>

<deferred>
## Deferred Ideas

- Static deployment target (Netlify/Vercel/GitHub Pages) — decided/handled in Phase 5 (Resilience + Ship).
- Date/time picker library choice (native inputs vs react-day-picker) — a Phase 3 (Search UI) decision.
- Debounced autocomplete implementation — Phase 3; Phase 1 only establishes the caching/query foundation (RESIL-02).

</deferred>

---

*Phase: 1-project-scaffold-typed-api-client*
*Context gathered: 2026-07-07*
