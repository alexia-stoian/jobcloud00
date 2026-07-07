# Stack Research

**Domain:** Client-only React SPA consuming a public transit REST API (transport.opendata.ch), deployed as static assets
**Researched:** 2026-07-07
**Confidence:** HIGH (versions verified live against npm; CORS verified live against the API)

## Executive Verdict

Build a **plain Vite + React 19 + TypeScript SPA** with **TanStack Query** for all API
fetching/caching/dedup, **React Hook Form + Zod** for the search form, **Tailwind CSS v4**
for styling, **use-debounce** for autocomplete throttling, **react-day-picker + date-fns**
for date/time, and **Vitest + React Testing Library + MSW** for tests (add **Playwright**
only if you want a couple of end-to-end smoke tests). Deploy static output to **Netlify or
Vercel** (GitHub Pages works but needs SPA-routing/base-path care).

The two facts that most shape this stack were **verified live, not assumed**:

1. **CORS is open.** Both `/v1/connections` and `/v1/locations` return
   `Access-Control-Allow-Origin: *`. Direct browser calls work with **no backend and no proxy**. ✅ HIGH
2. **Rate limits are tight.** transport.opendata.ch documents **~1000 requests/day per IP**.
   This makes request-shaping (debounced autocomplete, query caching/dedup) a
   **functional requirement, not an optimization** — hence TanStack Query is core, not optional. ⚠️ MEDIUM (documented limit; exact current number not machine-verifiable from the site, treat 1000/day as the design ceiling)

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Vite | 8.1.3 | Build tool + dev server | De-facto standard for React SPAs; instant HMR, native TS, tiny config. `create-vite` react-ts template is the canonical starting point. |
| React | 19.2.7 | UI library | Project constraint; v19 is stable with improved Suspense/transitions that pair well with data fetching. |
| react-dom | 19.2.7 | DOM renderer | Must match React version exactly. |
| TypeScript | 6.0.3 | Type system | Project constraint; strong typing of API response models is a stated goal. Use `strict: true`. |
| @vitejs/plugin-react | 6.0.3 | React support in Vite | Official React plugin (Babel-based Fast Refresh). Use this unless you specifically want SWC. |
| @tanstack/react-query | 5.101.2 | Server-state: fetch, cache, dedup, retry | **The keystone for this app.** Given the 1000/day rate cap, its request dedup + `staleTime` caching materially reduces API calls. Handles loading/error/empty states declaratively, covering the "handle API errors gracefully" requirement. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| react-hook-form | 7.81.0 | Search form state + validation | The search form (from, to, date, time, leave/arrive toggle) is a classic RHF use case — uncontrolled inputs, minimal re-renders, easy validation wiring. |
| zod | 4.4.3 | Schema validation + inferred types | Validate form input **and** parse API responses into typed models (`z.infer`). One schema → runtime safety + TS types, killing hand-written `any` casts. |
| @hookform/resolvers | latest (5.x) | Bridge Zod ↔ RHF | Needed to use a Zod schema as the RHF validation resolver. |
| use-debounce | 10.1.1 | Debounce autocomplete keystrokes | Autocomplete hits `/v1/locations` on every keystroke; debouncing (~250–300ms) is essential to stay under the rate cap. `useDebouncedCallback`/`useDebounce` are tiny and battle-tested. |
| react-day-picker | 10.0.1 | Date picker | Lightweight, accessible, unstyled-friendly (pairs with Tailwind), built on date-fns. Good fit for a single journey date. |
| date-fns | 4.4.0 | Date/time formatting + math | Tree-shakeable, immutable, TS-native. Format API timestamps, compute durations for the tiebreaker, build the `date`/`time` query params. |
| clsx | latest (2.x) | Conditional className joining | Trivial helper for Tailwind conditional classes (e.g. highlighting the recommended result). |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Vitest | 4.1.10 — unit/component test runner | Native Vite integration = shares your Vite config/transforms; Jest-compatible API. The default choice for Vite projects. |
| @testing-library/react | 16.3.2 — component testing | Standard for behavior-focused React tests. Pair with `@testing-library/user-event` and `@testing-library/jest-dom`. |
| MSW (Mock Service Worker) | 2.14.6 — API mocking | Mock `/v1/connections` and `/v1/locations` at the network layer for both Vitest and the browser. Lets you test ranking logic and error/empty states without burning the rate limit. **Use fixtures captured from the real API.** |
| Playwright | @playwright/test 1.61.1 — E2E (optional) | Add 2–3 smoke tests (search → results → expand legs) against MSW-mocked or recorded responses. Do **not** point E2E at the live API in CI (rate limit + flakiness). |
| Tailwind CSS | 4.3.2 — styling | v4 uses the Vite plugin (`@tailwindcss/vite`) + CSS-first config (`@import "tailwindcss"`), no `tailwind.config.js` required for basics. Fast, utility-first, great for a small responsive UI. |
| ESLint + typescript-eslint | latest (flat config) | `eslint.config.js` flat config is standard as of the current toolchain. Include `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh` (both ship in the Vite react-ts template). |
| Prettier | latest | Formatting. Keep separate from ESLint lint rules. |

## Installation

```bash
# Scaffold
npm create vite@latest swissroute -- --template react-ts
cd swissroute

# Core runtime
npm install @tanstack/react-query react-hook-form zod @hookform/resolvers \
  use-debounce react-day-picker date-fns clsx

# Styling (Tailwind v4)
npm install -D tailwindcss @tailwindcss/vite

# Testing
npm install -D vitest @testing-library/react @testing-library/user-event \
  @testing-library/jest-dom jsdom msw
npm install -D @playwright/test   # optional, only if doing E2E
```

Vite config essentials (`vite.config.ts`):

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.ts' },
  // base: '/<repo-name>/'  // ONLY needed for GitHub Pages project sites
})
```

## API Integration Notes (verified)

- **CORS:** ✅ Verified live 2026-07-07 — `GET /v1/connections` and `GET /v1/locations`
  both return `Access-Control-Allow-Origin: *`. No proxy/backend needed.
- **Preflight:** `OPTIONS` returns `405`, but this is harmless: the app makes **simple GET
  requests with no custom headers** (no `Authorization`, no `Content-Type` on GET), so
  browsers do **not** send a CORS preflight. Do not add custom request headers, or you'll
  trigger a preflight that the server rejects.
- **Auth:** No API key required.
- **Rate limit:** ~1000 requests/day/IP (documented). Design accordingly:
  - Debounce `/v1/locations` autocomplete (250–300ms) and require a min query length (≥2 chars).
  - Set TanStack Query `staleTime` generously (e.g. autocomplete 5 min, connections 60s) and enable dedup.
  - Consider a small in-memory/`localStorage` cache for repeated location lookups.
- **Endpoints used:** `/v1/locations?query=&type=station` (autocomplete),
  `/v1/connections?from=&to=&date=&time=&isArrivalTime=0|1` (journeys; `isArrivalTime=1`
  implements the "Arrive by" toggle). Each connection has `sections[]`/`legs` with
  `journey.category` (T=train, B=bus, etc.) — the field to derive "distinct transport types" from.

## TypeScript typing of API responses

- **Recommended:** Hand-write Zod schemas for the subset of fields you consume, then
  `z.infer` the TS types. This gives runtime validation (defends against the API returning
  nulls/missing legs) **and** static types from one source. Confidence: HIGH.
- The API has **no official OpenAPI/JSON-Schema**, so codegen (openapi-typescript) is not
  viable. Do not chase a full generated client — type only what you use.

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| TanStack Query | Plain `fetch` + `useEffect` | Only for a throwaway prototype. Given the 1000/day cap, hand-rolled caching/dedup/retry is more code and more bugs — not worth it here. |
| TanStack Query | SWR | SWR is fine and lighter; TanStack has richer devtools, retry/backoff, and query cancellation. Either works; TanStack is the more common 2025 default. |
| React Hook Form | Formik | Formik is heavier and less actively maintained; RHF has better TS + perf. |
| React Hook Form | Native controlled state | Acceptable for a 5-field form; RHF still wins on validation ergonomics + Zod integration. |
| Tailwind CSS v4 | CSS Modules | CSS Modules are great and zero-dep, but slower to build a responsive UI. Choose if the team dislikes utility classes. |
| Tailwind CSS v4 | MUI (Material UI) | Only if you want a full pre-built component library and accept the bundle weight + opinionated look. Overkill for one form + one result list. |
| react-day-picker | Native `<input type="date">`/`type="time"` | **Strongly consider native inputs for the MVP** — zero deps, accessible, mobile-friendly. Use react-day-picker only if you need a custom-styled calendar. |
| Vitest | Jest | Jest needs extra config to match Vite's transforms; Vitest is the native choice. |
| Netlify/Vercel | GitHub Pages | GH Pages is free and fine, but needs `base` path config + SPA 404 fallback. Use if you want zero external accounts. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Next.js / Remix / any SSR framework | Adds a server runtime the project explicitly excludes ("no backend", static deploy). SSR buys nothing for a client-only public API. | Vite SPA |
| Redux / Zustand / global state lib | The only meaningful state is server data (handled by TanStack Query) + form state (RHF). Global store is unnecessary complexity. | TanStack Query + RHF + local `useState` |
| Axios | Native `fetch` covers all needs; axios adds bundle weight and a redundant abstraction. | `fetch` inside TanStack Query fns |
| Moment.js | Deprecated, mutable, large, not tree-shakeable. | date-fns |
| A CORS proxy / serverless function | Unnecessary — CORS is open (verified). Adds infra, latency, and a failure point. | Direct browser `fetch` |
| Custom request headers on the GET calls | Triggers a CORS preflight the server rejects (`OPTIONS` → 405). | Plain GET, query params only |
| Hammering `/v1/locations` per keystroke | Blows the ~1000/day rate cap fast. | Debounce + min-length + caching |
| openapi-typescript / generated client | No official API schema exists. | Hand-written Zod schemas |

## Stack Patterns by Variant

**If the team prefers minimal dependencies (leanest MVP):**
- Drop react-day-picker → use native `<input type="date">` + `<input type="time">`.
- Drop RHF/Zod → controlled `useState` + a small manual validator.
- Keep TanStack Query (still justified by the rate limit) and Tailwind.
- Because: fewer moving parts; native date/time inputs are accessible and mobile-friendly.

**If styling velocity matters more than bundle size:**
- Add a headless component layer (Radix UI / Headless UI) on top of Tailwind for the
  connection-expand disclosure and autocomplete listbox accessibility.
- Because: correct ARIA for combobox/disclosure is fiddly to hand-roll.

**If E2E confidence is required before ship:**
- Add Playwright with recorded API fixtures (via MSW or Playwright route mocking).
- Because: validates the full search→rank→expand flow without touching the live rate limit.

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| react@19.2.7 | react-dom@19.2.7 | Must be the exact same version. |
| @vitejs/plugin-react@6 | vite@8 | Plugin major must track Vite major. |
| tailwindcss@4 | @tailwindcss/vite@4 | v4 uses the Vite plugin + CSS-first config; **do not** follow v3 `tailwind.config.js`/PostCSS tutorials. |
| vitest@4 | vite@8 | Vitest shares the Vite pipeline; keep them on compatible majors. |
| react-hook-form@7 | @hookform/resolvers@5 + zod@4 | Resolvers v5 supports Zod v4. |
| react-day-picker@10 | date-fns@4 | RDP v10 targets date-fns v4. |

## Sources

- Live `npm view <pkg> version` (2026-07-07) — all version numbers above. Confidence: HIGH.
- Live `curl -D -` against `transport.opendata.ch/v1/connections` and `/v1/locations`
  (2026-07-07) — confirmed `Access-Control-Allow-Origin: *`; `OPTIONS` → 405. Confidence: HIGH.
- transport.opendata.ch documented rate limit (~1000 req/day/IP) — from API docs; exact
  current figure not machine-verifiable from the landing page. Confidence: MEDIUM.
- Ecosystem conventions (Vite react-ts template, TanStack Query as server-state default,
  Vitest+RTL+MSW as the Vite testing trio). Confidence: HIGH.

---
*Stack research for: client-only React transit SPA*
*Researched: 2026-07-07*
