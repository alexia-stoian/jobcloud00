/**
 * Runnable demo of the Phase 2 scoring engine — NOT part of the app or the test suite.
 * Ranks the real captured API fixtures and prints a readable table so you can eyeball
 * how the "perfect ratio" (fewest modes vs travel time) picks the best trip.
 *
 * Run from the app/ directory:
 *   npx vite-node scripts/scoring-demo.ts
 */

import { ConnectionsResponseSchema } from '../src/api/types.ts'
import { rankConnections, type RankedTrip } from '../src/lib/scoring/rank.ts'
import { formatDuration } from '../src/lib/time/duration.ts'
import allRail from '../src/test/fixtures/connections-all-rail.json' with { type: 'json' }
import mixedMode from '../src/test/fixtures/connections-mixed-mode.json' with { type: 'json' }
import guardrail from '../src/test/fixtures/connections-degenerate-guardrail.json' with { type: 'json' }

function clock(ts: number | null): string {
  if (ts === null) return '  --  '
  return new Date(ts * 1000).toLocaleTimeString('de-CH', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Zurich',
  })
}

function modesOf(trip: RankedTrip): string {
  const counted = trip.breakdown
    .filter((b) => b.tag !== 'WALK')
    .map((b) => b.tag)
  const walks = trip.breakdown.filter((b) => b.tag === 'WALK').length
  const walkNote = walks > 0 ? ` (+${walks} walk)` : ''
  return counted.join(' + ') + walkNote
}

function show(title: string, raw: unknown): void {
  const parsed = ConnectionsResponseSchema.parse(raw)
  const { best, all } = rankConnections(parsed.connections)

  console.log('\n' + '='.repeat(78))
  console.log(title)
  console.log('='.repeat(78))
  console.log(
    'BEST'.padEnd(6) +
      'DEPART'.padEnd(8) +
      'ARRIVE'.padEnd(8) +
      'TIME'.padEnd(10) +
      '#TYPES'.padEnd(8) +
      'MODES',
  )
  console.log('-'.repeat(78))
  for (const trip of all) {
    console.log(
      (trip.isBest ? ' * ' : '   ').padEnd(6) +
        clock(trip.departureTimestamp).padEnd(8) +
        clock(trip.arrivalTimestamp).padEnd(8) +
        formatDuration(trip.durationMinutes).padEnd(10) +
        String(trip.distinctTypes).padEnd(8) +
        modesOf(trip),
    )
  }
  console.log('-'.repeat(78))
  if (best) {
    console.log(
      `-> Picked BEST: ${formatDuration(best.durationMinutes)}, ` +
        `${best.distinctTypes} transport type(s) - ${modesOf(best)}`,
    )
    console.log('   (internal score, not shown to users:', best.score, ')')
    console.log('   Leg-by-leg breakdown of the best trip:')
    for (const leg of best.breakdown) {
      console.log(
        `     - ${leg.tag.padEnd(6)} ${clock(leg.departureTimestamp)}->${clock(
          leg.arrivalTimestamp,
        )}  ${formatDuration(leg.durationMinutes).padEnd(9)} ${leg.fromName ?? '?'} -> ${
          leg.toName ?? '?'
        }`,
      )
    }
  }
}

show('ALL-RAIL fixture (Zurich HB -> ..., every option is 1 transport type)', allRail)
show('MIXED-MODE fixture (Zurich HB -> Lenzerheide, train + walk + bus)', mixedMode)
show('DEGENERATE GUARDRAIL (slow 1-mode 5h  vs  fast 2-mode 70min)', guardrail)

console.log('\nDone. The * row is what the app will surface as the recommended trip.\n')
