/**
 * Pure, React-free, network-free ranking engine (RANK-01) — the product's differentiator.
 *
 * Turns the 02-01 taxonomy into an actual ranking that prefers the SIMPLEST route (fewest
 * distinct transport types) while travel duration keeps a degenerate slow route from winning.
 *
 * Internal score = (10 × distinctTypes) + durationMinutes, LOWER wins (D-01). Each extra
 * distinct type "costs" 10 minutes, so a more-complex route only wins if it saves MORE than
 * 10 min per extra type (D-02 guardrail). The score is INTERNAL ONLY (D-04) — never shown to
 * the user; the UI displays real `durationMinutes`. Imports only TYPES from `../../api/types`
 * plus the pure `../time/duration` and `./modes` cores — no react, no network.
 */

import type { Connection, Section } from '../../api/types.ts'
import {
  computeDurationMinutes,
  parseDurationString,
} from '../time/duration.ts'
import { classifySection, countDistinctTypes, type SectionTag } from './modes.ts'

/**
 * A finite penalty substituted for an un-timable trip's duration so ordering stays TOTAL
 * (no NaN in comparisons). Large enough to sort any real trip ahead of an un-timable one.
 */
const UNTIMABLE_DURATION_PENALTY = 100_000

/** Per-section detail for the results detail panel (D-13). Self-contained: no re-derivation. */
export interface SectionBreakdown {
  tag: SectionTag
  category: string | null
  fromName: string | null
  toName: string | null
  departureTimestamp: number | null
  arrivalTimestamp: number | null
  departurePlatform: string | null
  arrivalPlatform: string | null
  durationMinutes: number
}

/** A single ranked connection with its score inputs and full breakdown. */
export interface RankedTrip {
  connection: Connection
  distinctTypes: number
  durationMinutes: number
  score: number
  transfers: number
  arrivalTimestamp: number | null
  departureTimestamp: number | null
  isBest: boolean
  breakdown: SectionBreakdown[]
}

/** Engine output: one global best trip + every trip in chronological order (D-12). */
export interface RankResult {
  best: RankedTrip | null
  all: RankedTrip[]
}

function firstSection(connection: Connection): Section | undefined {
  return connection.sections[0]
}

function lastSection(connection: Connection): Section | undefined {
  return connection.sections[connection.sections.length - 1]
}

function connectionDepartureTimestamp(connection: Connection): number | null {
  return firstSection(connection)?.departure.departureTimestamp ?? null
}

function connectionArrivalTimestamp(connection: Connection): number | null {
  return lastSection(connection)?.arrival.arrivalTimestamp ?? null
}

/**
 * Whole-journey span in minutes: first section's departure → last section's arrival via
 * epoch timestamps (D-10). Falls back to the `duration` string only when a needed timestamp
 * is null (D-11). Returns {@link DURATION_UNAVAILABLE} when neither path yields a value.
 */
export function computeConnectionDuration(connection: Connection): number {
  const dep = connectionDepartureTimestamp(connection)
  const arr = connectionArrivalTimestamp(connection)
  const fromTimestamps = computeDurationMinutes(dep, arr)
  if (!Number.isNaN(fromTimestamps)) {
    return fromTimestamps
  }
  return parseDurationString(connection.duration)
}

/**
 * Internal ranking score = (10 × distinctTypes) + durationMinutes, LOWER wins (D-01).
 * When duration is unavailable, a large finite penalty is substituted so an un-timable trip
 * sorts last without introducing NaN into the ordering.
 */
export function scoreConnection(connection: Connection): number {
  const duration = computeConnectionDuration(connection)
  const durationTerm = Number.isNaN(duration) ? UNTIMABLE_DURATION_PENALTY : duration
  return 10 * countDistinctTypes(connection) + durationTerm
}

/** Ordered, classified per-section detail for a connection (D-13). */
export function buildBreakdown(connection: Connection): SectionBreakdown[] {
  return connection.sections.map((section) => ({
    tag: classifySection(section),
    category: section.journey?.category ?? null,
    fromName: section.departure.station.name ?? null,
    toName: section.arrival.station.name ?? null,
    departureTimestamp: section.departure.departureTimestamp,
    arrivalTimestamp: section.arrival.arrivalTimestamp,
    departurePlatform: section.departure.platform ?? null,
    arrivalPlatform: section.arrival.platform ?? null,
    durationMinutes: computeDurationMinutes(
      section.departure.departureTimestamp,
      section.arrival.arrivalTimestamp,
    ),
  }))
}

function toRankedTrip(connection: Connection): RankedTrip {
  const duration = computeConnectionDuration(connection)
  return {
    connection,
    distinctTypes: countDistinctTypes(connection),
    durationMinutes: duration,
    score: scoreConnection(connection),
    transfers: connection.transfers ?? 0,
    arrivalTimestamp: connectionArrivalTimestamp(connection),
    departureTimestamp: connectionDepartureTimestamp(connection),
    isBest: false,
    breakdown: buildBreakdown(connection),
  }
}

/** A nullish timestamp sorts LAST. Compares two nullable timestamps ascending. */
function compareTimestampAsc(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0
  if (a === null) return 1
  if (b === null) return -1
  return a - b
}

/**
 * Pick the single global best trip: lowest score, then tiebreak per D-03 —
 * fewer transfers, then earlier arrival timestamp (nullish arrival sorts last).
 */
function isBetter(candidate: RankedTrip, current: RankedTrip): boolean {
  if (candidate.score !== current.score) return candidate.score < current.score
  if (candidate.transfers !== current.transfers) {
    return candidate.transfers < current.transfers
  }
  return compareTimestampAsc(candidate.arrivalTimestamp, current.arrivalTimestamp) < 0
}

/**
 * Rank a set of connections into `{ best, all }` (D-12). `best` is the single global
 * lowest-score trip (tiebroken per D-03). `all` is EVERY trip in chronological order by
 * departure timestamp, with the best trip flagged in place. Does not mutate the input.
 */
export function rankConnections(connections: Connection[]): RankResult {
  if (connections.length === 0) {
    return { best: null, all: [] }
  }

  const trips = connections.map(toRankedTrip)

  let best = trips[0]!
  for (const trip of trips) {
    if (isBetter(trip, best)) {
      best = trip
    }
  }
  best.isBest = true

  const all = [...trips].sort((a, b) =>
    compareTimestampAsc(a.departureTimestamp, b.departureTimestamp),
  )

  return { best, all }
}
