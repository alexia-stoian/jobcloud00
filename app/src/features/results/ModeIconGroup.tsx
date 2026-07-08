import { classifySection, extractModes } from '../../lib/scoring/modes.ts'
import type { Connection } from '../../api/types.ts'
import { ModeIcon, WalkIcon } from '../search/icons.tsx'
import { MODE_LABEL, formatChanges } from './resultsText.ts'

const MAX_VISIBLE = 4

export interface ModeIconGroupProps {
  connection: Connection
  transfers: number
}

/**
 * Renders a trip's distinct counted modes (first-seen order via `extractModes`, walk excluded
 * — D-09) as a row of `ModeIcon`s. A subtle muted walk hint is shown when the trip has a walk
 * section, but it is never counted. Overflow past {@link MAX_VISIBLE} collapses to a muted `+N`.
 * Icons are decorative (`aria-hidden`); the group carries the human-readable summary as its
 * `aria-label` (UI-SPEC §4 / Copywriting Contract).
 */
export function ModeIconGroup({ connection, transfers }: ModeIconGroupProps) {
  const modes = extractModes(connection)
  const hasWalk = connection.sections.some(
    (section) => classifySection(section) === 'WALK',
  )
  const visible = modes.slice(0, MAX_VISIBLE)
  const overflow = modes.length - visible.length

  const label = [formatChanges(transfers), ...modes.map((m) => MODE_LABEL[m])].join(
    ', ',
  )

  return (
    <span
      role="group"
      aria-label={label}
      className="inline-flex flex-wrap items-center gap-1 text-slate-600"
    >
      {visible.map((mode, i) => (
        <ModeIcon key={`${mode}-${i}`} mode={mode} size={18} />
      ))}
      {overflow > 0 && (
        <span className="text-[14px] font-normal text-slate-500">+{overflow}</span>
      )}
      {hasWalk && <WalkIcon size={16} className="text-slate-400" />}
    </span>
  )
}
