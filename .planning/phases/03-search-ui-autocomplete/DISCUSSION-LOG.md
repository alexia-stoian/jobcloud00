# Phase 3 — Discussion Log

**Date:** 2026-07-07
**Mode:** discuss (default)

## Areas discussed (all four)

### Layout & visual style
- **Q: Where should the search form live?** → **Persistent top search bar** (results fill
  below; SBB/Google Maps pattern). Options offered: top bar / centered card that moves up /
  sidebar.
- **Q: Visual direction?** → **Swiss/SBB-inspired** (white, Swiss red accent, strong type).
  Options: SBB-inspired / neutral modern / minimal monochrome.

### Autocomplete behavior
- **Q: What does each suggestion show?** → **Name + type icon + region hint when helpful**.
  Options: name+icon+region / name+icon / name only.
- **Q: How aggressive?** → **300ms debounce, min 2 characters**. Options: 300/2 / 200/1 / 500/3.
- **Q: Loading/no-results/error?** → **Inline status inside the dropdown**. Options: inline / silent.

### Date/time & direction control
- **Q: Picker implementation?** → **Native HTML date/time inputs** (default now). Options: native / custom.
- **Q: Leave-at vs Arrive-by presentation?** → **Segmented toggle**. Options: segmented / dropdown.
- **Q: Swap button placement?** → **Between the two fields, circular icon button**. Options: between / to the side.

### Validation, submit & what-happens-on-submit
- **Q: When do errors appear?** → **On submit, inline messages; Search disabled until both
  stations selected**. Options: on-submit / live.
- **Q: What should a valid submit DO (given Phase 4/2 don't exist yet)?** → **Throwaway debug
  results panel** that calls the real connections API and dumps a minimal raw list
  (dep/arr/duration). Options: debug panel / show payload only / loading no-op.

## Key outcome
The throwaway debug panel (D-14) makes Phase 3 independently checkable end-to-end without
Phase 2 (ranking) or Phase 4 (results UI). Marked explicitly disposable — Phase 4 replaces it.

## Output
- Wrote `03-CONTEXT.md` (14 decisions D-01…D-14).
