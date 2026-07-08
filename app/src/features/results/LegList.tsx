import type { Connection } from '../../api/types.ts'
import type { SectionBreakdown } from '../../lib/scoring/rank.ts'
import type { ModeClass } from '../../lib/scoring/modes.ts'
import { formatDuration } from '../../lib/time/duration.ts'
import { ModeIcon, WalkIcon } from '../search/icons.tsx'
// --- Phase 8 (Trip Realtime) wire-in — delete this import + marked blocks below to remove ---
import { DelayBadge } from '../realtime/DelayBadge.tsx'
import { formatClock } from './resultsText.ts'

export interface LegListProps {
  breakdown: SectionBreakdown[]
  // --- Phase 8 (Trip Realtime) wire-in — optional; delete this prop + marked blocks below to remove ---
  connection?: Connection
}

function PlatformChip({ platform }: { platform: string | null }) {
  if (platform === null) return null

  return (
    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[14px] text-slate-500">
      Pl. {platform}
    </span>
  )
}

/**
 * Vertical per-leg timeline rendering a trip's `breakdown` directly (D-10, RESULT-03) — no
 * re-derivation. Transit legs show mode/line tag, from/to stations, times, per-leg duration and
 * a `Pl. {platform}` chip when platform data is present. Walk legs render as a visually distinct
 * dashed, muted `Walk {n} min` segment (no line tag, no colored icon).
 */
export function LegList({ breakdown, connection }: LegListProps) {
  return (
    <ol role="list" className="flex flex-col gap-2">
      {breakdown.map((leg, i) => {
        const isWalk = leg.tag === 'WALK'
        if (isWalk) {
          const label = Number.isNaN(leg.durationMinutes)
            ? 'Walk'
            : `Walk ${leg.durationMinutes} min`

          return (
            <li
              key={i}
              className="flex items-center gap-2 border-l-2 border-dashed border-slate-300 pl-3 text-[16px] text-slate-500"
            >
              <WalkIcon size={16} className="text-slate-400" />
              <span>{label}</span>
            </li>
          )
        }

        const realtimeSection = connection?.sections[i]

        return (
          <li
            key={i}
            className="flex flex-col gap-1 border-l-2 border-slate-200 pl-3"
          >
            <div className="flex items-center gap-2">
              <ModeIcon mode={leg.tag as ModeClass} size={18} className="text-slate-600" />
              {leg.category && (
                <span className="text-[14px] font-semibold text-slate-900">
                  {leg.category}
                </span>
              )}
              <span className="text-[14px] text-slate-500">
                {formatDuration(leg.durationMinutes)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[16px] text-slate-900">
              <span className="tabular-nums text-slate-500">
                {formatClock(leg.departureTimestamp)}
              </span>
              {/* --- Phase 8 (Trip Realtime): departure delay badge; delete this block to remove. --- */}
              <DelayBadge delayMinutes={realtimeSection?.departure.delay} />
              <span>{leg.fromName ?? '—'}</span>
              <PlatformChip platform={leg.departurePlatform} />
            </div>
            <div className="flex items-center gap-2 text-[16px] text-slate-900">
              <span className="tabular-nums text-slate-500">
                {formatClock(leg.arrivalTimestamp)}
              </span>
              {/* --- Phase 8 (Trip Realtime): arrival delay badge; delete this block to remove. --- */}
              <DelayBadge delayMinutes={realtimeSection?.arrival.delay} />
              <span>{leg.toName ?? '—'}</span>
              <PlatformChip platform={leg.arrivalPlatform} />
            </div>
          </li>
        )
      })}
    </ol>
  )
}
