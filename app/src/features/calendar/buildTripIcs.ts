import type { RankedTrip, SectionBreakdown } from '../../lib/scoring/rank.ts'

/**
 * Phase 10 deletable calendar export core: remove `features/calendar/` plus the DetailPanel wire-in
 * to delete the feature. Pure TS only; missing trip times fall back to the known endpoint/DTSTAMP so
 * the generated VEVENT stays valid, and DTEND is omitted when no arrival timestamp is available.
 */

const PRODID = '-//SwissRoute//Trip//EN'

export function icsDateUTC(epochSeconds: number): string {
  const date = new Date(epochSeconds * 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(
    date.getUTCHours(),
  )}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function foldIcsLine(line: string): string[] {
  const maxLength = 75
  if (line.length <= maxLength) return [line]

  const folded: string[] = []
  let remaining = line
  while (remaining.length > maxLength) {
    folded.push(remaining.slice(0, maxLength))
    remaining = ` ${remaining.slice(maxLength)}`
  }
  folded.push(remaining)
  return folded
}

function tripSummary(trip: RankedTrip): string {
  const from = trip.connection.from.station.name
  const to = trip.connection.to.station.name
  return from && to ? `${from} → ${to}` : 'Trip'
}

function legLabel(leg: SectionBreakdown): string {
  return leg.category ?? leg.tag
}

function legDescription(trip: RankedTrip): string {
  const legs = trip.breakdown
    .filter((leg) => leg.tag !== 'WALK')
    .map((leg) => {
      const from = leg.fromName ?? 'Unknown origin'
      const to = leg.toName ?? 'Unknown destination'
      return `${legLabel(leg)}: ${from} → ${to}`
    })

  if (legs.length === 0) {
    return tripSummary(trip)
  }
  return legs.join('\n')
}

function stableUid(trip: RankedTrip): string {
  const from = trip.connection.from.station.name ?? 'from'
  const to = trip.connection.to.station.name ?? 'to'
  const dep = trip.departureTimestamp ?? 'unknown-departure'
  const arr = trip.arrivalTimestamp ?? 'unknown-arrival'
  const suffix = `${from}-${to}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${dep}-${arr}-${suffix || 'trip'}@swissroute.local`
}

export function buildTripIcs(trip: RankedTrip): string {
  const nowSeconds = Math.floor(Date.now() / 1000)
  const dtstamp = icsDateUTC(nowSeconds)
  const startSeconds = trip.departureTimestamp ?? trip.arrivalTimestamp ?? nowSeconds
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(stableUid(trip))}`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${icsDateUTC(startSeconds)}`,
  ]

  if (trip.arrivalTimestamp !== null) {
    lines.push(`DTEND:${icsDateUTC(trip.arrivalTimestamp)}`)
  }

  lines.push(
    `SUMMARY:${escapeIcsText(tripSummary(trip))}`,
    `DESCRIPTION:${escapeIcsText(legDescription(trip))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  )

  return `${lines.flatMap(foldIcsLine).join('\r\n')}\r\n`
}
