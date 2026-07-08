import { connections, type ConnectionParams } from '../../api/connections.ts'
import type { Connection } from '../../api/types.ts'
import { connectionKey } from './connectionKey.ts'

/**
 * Fetch the full ±WINDOW_HOURS window of connections around a requested time as one
 * de-duplicated set (D-01). The transport.opendata.ch `page` param is capped at 0–3 and
 * `limit` at 16, so four pages cannot span ±12h — the reliable mechanism is a bidirectional
 * datetime cursor (RESEARCH §Recommended algorithm): walk forward with `isArrivalTime=0`
 * anchored on the latest returned departure, and backward with `isArrivalTime=1` anchored on
 * the earliest returned arrival, accumulating into a Map keyed by {@link connectionKey}.
 *
 * Ranking (rankConnections) sorts + flags the best downstream — this layer does NOT sort.
 */

export const WINDOW_HOURS = 12
export const PAGE_LIMIT = 16
export const MAX_CALLS_PER_DIRECTION = 12

export interface FetchConnectionWindowParams {
  from: string
  to: string
  date?: string
  time?: string
  isArrivalTime?: 0 | 1
}

/** Zurich wall-clock `date`/`time` the API expects for a given epoch-second cursor. */
export function formatZurichCursor(epochSeconds: number): {
  date: string
  time: string
} {
  const d = new Date(epochSeconds * 1000)
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Zurich',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
  return { date, time }
}

/** Europe/Zurich UTC offset (seconds) at a given epoch instant, via Intl (DST-safe). */
function zurichOffsetSeconds(epochSeconds: number): number {
  const d = new Date(epochSeconds * 1000)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Zurich',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(d)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const asUTC =
    Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
      get('second'),
    ) / 1000
  return asUTC - epochSeconds
}

/** Interpret a Zurich wall-clock `date`+`time` as an absolute epoch-second instant. */
export function zurichWallClockToEpoch(date: string, time: string): number {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const guess = Date.UTC(y ?? 1970, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0) / 1000
  return guess - zurichOffsetSeconds(guess)
}

function departureEpoch(c: Connection): number | null {
  return c.from.departureTimestamp ?? c.sections[0]?.departure.departureTimestamp ?? null
}

function arrivalEpoch(c: Connection): number | null {
  return c.to.arrivalTimestamp ?? c.sections.at(-1)?.arrival.arrivalTimestamp ?? null
}

export async function fetchConnectionWindow(
  params: FetchConnectionWindowParams,
): Promise<Connection[]> {
  const { from, to } = params
  const nowSeconds = Math.floor(Date.now() / 1000)
  const nowZurich = formatZurichCursor(nowSeconds)
  const anchorDate = params.date && params.date !== '' ? params.date : nowZurich.date
  const anchorTime = params.time && params.time !== '' ? params.time : nowZurich.time
  const anchorEpoch = zurichWallClockToEpoch(anchorDate, anchorTime)
  const lowerBound = anchorEpoch - WINDOW_HOURS * 3600
  const upperBound = anchorEpoch + WINDOW_HOURS * 3600

  const collected = new Map<string, Connection>()

  const call = (
    date: string,
    time: string,
    isArrivalTime: 0 | 1,
  ): Promise<Connection[]> => {
    const query: ConnectionParams = {
      from,
      to,
      date,
      time,
      isArrivalTime,
      limit: PAGE_LIMIT,
    }
    return connections(query)
  }

  // Forward walk (future departures).
  let fwdDate = anchorDate
  let fwdTime = anchorTime
  for (let i = 0; i < MAX_CALLS_PER_DIRECTION; i++) {
    const page = await call(fwdDate, fwdTime, 0)
    if (page.length === 0) break
    let added = 0
    let latestDep = -Infinity
    for (const c of page) {
      const key = connectionKey(c)
      if (!collected.has(key)) {
        collected.set(key, c)
        added += 1
      }
      const dep = departureEpoch(c)
      if (dep !== null && dep > latestDep) latestDep = dep
    }
    if (added === 0) break
    if (latestDep === -Infinity) break
    if (latestDep >= upperBound) break
    const next = formatZurichCursor(latestDep + 60)
    fwdDate = next.date
    fwdTime = next.time
  }

  // Backward walk (past arrivals).
  let bwdDate = anchorDate
  let bwdTime = anchorTime
  for (let i = 0; i < MAX_CALLS_PER_DIRECTION; i++) {
    const page = await call(bwdDate, bwdTime, 1)
    if (page.length === 0) break
    let added = 0
    let earliestDep = Infinity
    let earliestArr = Infinity
    for (const c of page) {
      const key = connectionKey(c)
      if (!collected.has(key)) {
        collected.set(key, c)
        added += 1
      }
      const dep = departureEpoch(c)
      if (dep !== null && dep < earliestDep) earliestDep = dep
      const arr = arrivalEpoch(c)
      if (arr !== null && arr < earliestArr) earliestArr = arr
    }
    if (added === 0) break
    if (earliestDep !== Infinity && earliestDep <= lowerBound) break
    if (earliestArr === Infinity) break
    const next = formatZurichCursor(earliestArr - 60)
    bwdDate = next.date
    bwdTime = next.time
  }

  return [...collected.values()]
}
