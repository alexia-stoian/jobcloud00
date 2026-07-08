---
phase: 05-resilience-ship
plan: 04
subsystem: deploy
tags: [netlify, spa-fallback, vite-build, code-splitting, leaflet]
requires: [05-02, 05-03]
provides: [static-build-config, spa-history-fallback]
affects: [app/netlify.toml, app/public/_redirects]
tech-stack:
  added: []
  patterns: [spa-history-fallback-200-rewrite, netlify-root-serve-no-base-change, leaflet-lazy-chunk]
key-files:
  created:
    - app/netlify.toml
    - app/public/_redirects
  modified: []
decisions:
  - "SPA fallback via 200 rewrite (not 301) in both netlify.toml and _redirects (belt-and-suspenders)"
  - "No Vite base change — Netlify serves at domain root, default base '/' keeps Leaflet asset URLs resolving (D-08)"
  - "Live public deploy deferred to user (localhost review first); Task 2 checkpoint not executed"
metrics:
  duration: ~10m
  completed: 2026-07-08
  tasks-completed: 1
  tasks-deferred: 1
requirements: [RESIL-01]
status: complete
---

# Phase 5 Plan 04: Static Deploy Config + Optimized Build Summary

SPA history-fallback config for Netlify plus a verified optimized static build with Leaflet code-split out of the initial bundle; the live public deploy is intentionally deferred to the user for post-localhost-review.

## What Was Built

**Task 1 (complete):** Netlify deploy configuration and production build verification.

- `app/netlify.toml` — `[build]` with `base = "app"`, `command = "npm run build"`, `publish = "dist"`; `[[redirects]]` block `from = "/*"`, `to = "/index.html"`, `status = 200` (SPA history fallback, 200 rewrite not 301).
- `app/public/_redirects` — the one-line `/*    /index.html   200` so the fallback is copied into `dist/` regardless of host build settings.
- **No Vite `base` change** — Netlify serves at domain root, so default `base: '/'` keeps Leaflet CSS/asset URLs resolving (RESEARCH anti-pattern avoided, D-08).
- Ran `npm run build` (`tsc -b && vite build`) → exit 0, no type errors.

## Bundle Size Record (D-09, success criterion 5)

`npm run build` output (`vite v8.1.3`, 225 modules transformed, built in 262ms):

| Asset | Raw | Gzip | Notes |
|-------|-----|------|-------|
| `dist/index.html` | 0.43 kB | 0.30 kB | entry HTML |
| `dist/assets/index-BCP6ZqgH.js` | **324.20 kB** | **97.53 kB** | **initial/main entry chunk** (React + app + query layer) |
| `dist/assets/index-Bbn_4_0-.css` | 16.78 kB | 4.15 kB | initial CSS (Tailwind) |
| `dist/assets/TripMap-CUJHX1uC.js` | **154.17 kB** | **45.44 kB** | **separate lazy Leaflet chunk** (fetched on "Show on map") |
| `dist/assets/TripMap-vh-t_kPv.css` | 15.09 kB | 6.36 kB | lazy Leaflet CSS chunk |

**Leaflet is confirmed code-split into a separate lazy chunk:**
- The `TripMap-*.js` chunk contains Leaflet (grep match = 1); it is fetched on demand via the 05-03 `React.lazy(() => import('./TripMap.tsx'))` in `TripMapSection.tsx`.
- The initial `index-*.js` entry chunk contains **no** Leaflet markers (`L.Icon` / `leaflet-container` grep match = 0) — proving the ~150–160 KB Leaflet cost (raw) / ~45 KB gzip no longer loads on first paint. Matches RESEARCH assumption A4.

## Verification Results (all green)

| Check | Command | Result |
|-------|---------|--------|
| Production build | `npm run build` | exit 0; `dist/index.html` + hashed JS/CSS + `_redirects` present; Leaflet in separate chunk |
| Preview serves build | `npm run preview` | HTTP 200 at http://localhost:4173/, `#root` div present |
| Full test suite | `npx vitest run` | **215 tests passed / 38 files** |
| Type check | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0 |

`dist/_redirects` verified copied with correct content (`/*    /index.html   200`).

## Deferred — Live Public Deploy (Task 2)

**Task 2 is a `checkpoint:human-verify` deploy step and was intentionally NOT executed** per the user's scope limit: the user wants to review the app on localhost first and will trigger the actual public deploy themselves.

Deferred work (awaiting user's green light for live deploy):
- Running the live Netlify deploy (git-connected import with base dir `app`, OR terminal `npx netlify login` + `npx netlify deploy --dir=dist --prod`).
- Opening the returned live URL and confirming the three production origins from the deployed origin:
  1. **transport.opendata.ch** — real search (e.g. Zürich → Bern) returns ranked connections (D-10 CORS).
  2. **OpenStreetMap tiles** — "Show on map" renders tiles (D-10; occasional grey tiles acceptable per OSM low-volume policy).
  3. **Open-Meteo** — "Show weather" renders weather rows (D-10 CORS).
  4. SPA fallback: hard-refresh of a non-root path serves `index.html` (no host 404).
- Recording the live URL in this SUMMARY.

The committed `netlify.toml` already encodes the full deploy config, so the user's deploy is one action away. No live-URL acceptance record can be produced until the user deploys — success criterion 5's "loads at a public URL" clause remains **pending user deploy**; all other success criteria (static build, code-split, SPA fallback config, bundle size documented) are **met**.

## Deviations from Plan

**Scope-limited by explicit user instruction:** Task 2 (live deploy checkpoint) deferred to the user for post-localhost review. This is a deliberate scope limit, not an auto-deviation. No live deploy / Netlify login / public-URL push was attempted. No code deviations (Rules 1–4) were needed — the build, tests, tsc, and lint were all green as written.

Additionally, `npm run preview` was run (beyond the strict Task 1 scope) to confirm the production build serves locally, per the user's localhost-review instruction.

## Commits

- `7652c99` — feat(05-04): add Netlify SPA fallback config for static deploy

## Self-Check: PASSED

- `app/netlify.toml` — FOUND
- `app/public/_redirects` — FOUND
- `dist/index.html` — FOUND (build output)
- `dist/_redirects` — FOUND (copied into build)
- `dist/assets/TripMap-CUJHX1uC.js` (Leaflet lazy chunk) — FOUND
- Commit `7652c99` — FOUND in git log
