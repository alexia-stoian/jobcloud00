---
phase: 01-project-scaffold-typed-api-client
plan: 01
subsystem: infra
tags: [vite, react, typescript, tailwind, tanstack-query, vitest, msw, testing]

requires: []
provides:
  - "app/ Vite + React 19 + TS(strict) + Tailwind v4 project scaffold"
  - "Shared configured QueryClient (staleTime/gcTime, refetchOnWindowFocus off) for RESIL-02 dedup"
  - "Vitest + React Testing Library + MSW test harness (src/test/setup.ts exports server)"
  - "Passing cache-dedup test demonstrating RESIL-02 caching foundation"
affects: [01-02-api-client, 01-03-time-core-fixtures, all-later-phases]

tech-stack:
  added:
    - "vite@8.1.3"
    - "react@19.2.7 / react-dom@19.2.7"
    - "typescript@6.0.3 (strict + noUncheckedIndexedAccess + exactOptionalPropertyTypes)"
    - "@vitejs/plugin-react@6.0.3"
    - "@tanstack/react-query@5.101.2"
    - "tailwindcss@4.3.2 + @tailwindcss/vite@4.3.2 (CSS-first)"
    - "vitest@4.1.10 + @testing-library/react@16.3.2 + @testing-library/jest-dom + @testing-library/user-event"
    - "jsdom@29.1.1, msw@2.14.6"
    - "eslint@10 flat config + typescript-eslint@8"
  patterns:
    - "Client-only SPA in app/ subfolder; no backend/proxy (CORS open)"
    - "Server-state via TanStack Query with generous staleTime for rate-limit protection"
    - "MSW node server with onUnhandledRequest:'error' — tests never touch the live API"

key-files:
  created:
    - "app/package.json / package-lock.json"
    - "app/vite.config.ts (react + tailwind plugins, vitest jsdom config)"
    - "app/tsconfig.json / tsconfig.app.json / tsconfig.node.json"
    - "app/eslint.config.js"
    - "app/src/main.tsx (QueryClientProvider)"
    - "app/src/App.tsx (Tailwind-styled placeholder)"
    - "app/src/index.css (@import tailwindcss)"
    - "app/src/queryClient.ts (queryClient + DEFAULT_STALE_TIME/DEFAULT_GC_TIME)"
    - "app/src/test/setup.ts (MSW server + lifecycle)"
    - "app/src/test/cache.test.tsx (RESIL-02 dedup proof)"
    - "app/src/vite-env.d.ts"
  modified: []

key-decisions:
  - "Pinned dependency versions to those verified live in STACK.md (vite 8, react 19.2.7, ts 6, tailwind 4)"
  - "Added tsconfig.app.json/tsconfig.node.json (solution-style references) so `tsc -b` build works"
  - "Wired eslint react-hooks/react-refresh plugins manually as objects (eslint 10 rejects array-form plugins)"

patterns-established:
  - "Pattern: per-key TanStack Query caching deduplicates identical reads (RESIL-02)"
  - "Pattern: MSW-backed component tests with a shared server and per-test server.use()"

requirements-completed: [RESIL-02]

coverage:
  - id: D1
    description: "app/ scaffold runs, type-checks (strict), and builds (Vite+React19+TS+Tailwind v4)"
    verification:
      - kind: automated
        ref: "cd app; npx tsc -b (exit 0)"
        status: pass
      - kind: automated
        ref: "cd app; npm run build (dist/ produced)"
        status: pass
    human_judgment: false
  - id: D2
    description: "TanStack Query caching foundation deduplicates identical reads (RESIL-02)"
    requirement: "RESIL-02"
    verification:
      - kind: unit
        ref: "app/src/test/cache.test.tsx#serves the second identical read from cache — handler called once"
        status: pass
      - kind: unit
        ref: "app/src/test/cache.test.tsx#control: distinct queryKeys each hit the network — handler called twice"
        status: pass
    human_judgment: false
  - id: D3
    description: "Vitest + RTL + MSW harness operational for downstream plans"
    verification:
      - kind: automated
        ref: "cd app; npx vitest run (2 passed)"
        status: pass
    human_judgment: false

duration: 22 min
completed: 2026-07-07
status: complete
---

# Phase 01 Plan 01: Project Scaffold Summary

**Vite 8 + React 19 + TypeScript 6 (strict) + Tailwind v4 SPA scaffold with a shared TanStack Query client and an MSW/Vitest harness proving RESIL-02 cache dedup.**

## Performance

- **Duration:** ~22 min
- **Completed:** 2026-07-07
- **Tasks:** 3
- **Files modified:** 15 created

## Accomplishments
- Scaffolded the `app/` SPA (Vite 8, React 19.2.7, TS 6 strict with `noUncheckedIndexedAccess`/`exactOptionalPropertyTypes`, Tailwind v4 CSS-first) — installs, type-checks, and builds cleanly.
- Configured a shared `QueryClient` (60s staleTime, 5min gcTime, `refetchOnWindowFocus: false`) plus `QueryClientProvider` wiring in `main.tsx`, establishing the RESIL-02 caching foundation.
- Stood up the Vitest (jsdom) + React Testing Library + MSW harness with a strict, shared node server.
- Added `cache.test.tsx` proving same-key reads dedup to one network call and distinct keys hit twice (control) — executable RESIL-02 evidence.

## Task Commits

1. **Task 1: Scaffold app/** - `b8dfee7` (feat)
2. **Task 2: QueryClient + provider + MSW/Vitest harness** - `c9d3443` (feat)
3. **Task 3: RESIL-02 cache dedup test (+ eslint fix)** - `ad00852` (test)

## Files Created/Modified
- `app/package.json`, `app/package-lock.json` - pinned dependency manifest
- `app/vite.config.ts` - react + tailwind plugins, Vitest jsdom/globals/setupFiles
- `app/tsconfig.json` / `tsconfig.app.json` / `tsconfig.node.json` - strict TS project refs
- `app/eslint.config.js` - eslint 10 flat config
- `app/src/main.tsx` - entry with QueryClientProvider
- `app/src/App.tsx` - Tailwind-styled placeholder
- `app/src/index.css` - `@import "tailwindcss"`
- `app/src/queryClient.ts` - shared client + cache-time constants
- `app/src/test/setup.ts` - MSW server + lifecycle hooks
- `app/src/test/cache.test.tsx` - RESIL-02 dedup + control tests
- `app/src/vite-env.d.ts` - vite client types

## Decisions Made
- Pinned dep versions to STACK.md-verified releases (vite 8.1.3, react 19.2.7, typescript 6.0.3, tailwind 4.3.2).
- Used solution-style tsconfig (app/node references) so `tsc -b` powers the build script.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] eslint flat config incompatibility**
- **Found during:** Task 3 (verification, `npm run lint`)
- **Issue:** `eslint-plugin-react-hooks@7` `recommended-latest` config ships `plugins` as an array; eslint 10 requires an object, breaking `eslint .`.
- **Fix:** Declared `react-hooks`/`react-refresh` plugins explicitly as objects and spread only `configs.recommended.rules`.
- **Files modified:** app/eslint.config.js
- **Verification:** `npm run lint` exits 0.
- **Committed in:** ad00852 (Task 3 commit)

**2. [Rule 1 - Plan drift] Added tsconfig.app.json + vite-env.d.ts**
- **Found during:** Task 1
- **Issue:** Plan listed `tsconfig.json`/`tsconfig.node.json` only; a solution-style setup needs `tsconfig.app.json`, and side-effect CSS import needs `vite/client` types.
- **Fix:** Added `tsconfig.app.json` (app compiler options) and `src/vite-env.d.ts`.
- **Verification:** `tsc -b` and `vite build` both succeed.
- **Committed in:** b8dfee7 (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 plan drift)
**Impact on plan:** Both necessary for a working build/lint. No scope creep.

## Issues Encountered
- Plan's verify command `vitest run --reporter=basic` fails on Vitest 4 (the `basic` reporter was removed). Ran with the default reporter instead; `npm run test` uses `vitest run` (no `--reporter`), so no lasting impact.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Scaffold, QueryClient, and MSW/Vitest harness are ready for plan 01-02 (typed API client + Zod schemas) and 01-03 (time core + real fixtures).
- No blockers.

---
*Phase: 01-project-scaffold-typed-api-client*
*Completed: 2026-07-07*
