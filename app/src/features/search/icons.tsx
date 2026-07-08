import type { SVGProps } from 'react'
import type { ModeClass } from '../../lib/scoring/modes.ts'

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number
}

function baseProps({ size = 20, ...rest }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
    ...rest,
  }
}

/** Generic map-pin fallback used when a station type cannot be derived. */
function PinIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10Z" />
      <circle cx="12" cy="11" r="2" />
    </svg>
  )
}

function TrainIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <rect x="6" y="3" width="12" height="13" rx="2" />
      <path d="M6 10h12" />
      <circle cx="9" cy="13" r="0.6" fill="currentColor" />
      <circle cx="15" cy="13" r="0.6" fill="currentColor" />
      <path d="M8 16l-2 4M16 16l2 4" />
    </svg>
  )
}

function TramIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <rect x="6" y="4" width="12" height="12" rx="2" />
      <path d="M6 11h12M12 2v2" />
      <path d="M8 16l-1 4M16 16l1 4" />
    </svg>
  )
}

/** International metro/underground mark: an "M" inside a rounded square. */
function MetroIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <path d="M8 16V9l4 4 4-4v7" />
    </svg>
  )
}

function BusIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <rect x="4" y="5" width="16" height="11" rx="2" />
      <path d="M4 11h16" />
      <circle cx="8" cy="18" r="1.4" />
      <circle cx="16" cy="18" r="1.4" />
    </svg>
  )
}

function BoatIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4 15h16l-2 5H6l-2-5Z" />
      <path d="M12 4v7M12 4l5 3-5 2" />
      <path d="M4 15l8-2 8 2" />
    </svg>
  )
}

function CableIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M3 5l18 4" />
      <rect x="8" y="9" width="8" height="7" rx="1.5" />
      <path d="M12 9v-2" />
      <path d="M9 16v3M15 16v3" />
    </svg>
  )
}

/** Generic fallback glyph for the OTHER mode class. */
function OtherIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <circle cx="12" cy="12" r="8" />
      <path d="M9 10a3 3 0 1 1 4 2.8c-.7.3-1 .7-1 1.7" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" />
    </svg>
  )
}

/** Walking figure — display-only hint for a walk leg (never counted, D-09). */
export function WalkIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <circle cx="13" cy="4.5" r="1.6" />
      <path d="M12 8l-2 4 2 2v6" />
      <path d="M12 8l3 2 2 1" />
      <path d="M10 12l-2 2-2 4" />
    </svg>
  )
}

const MODE_ICON: Record<ModeClass, (props: IconProps) => React.JSX.Element> = {
  TRAIN: TrainIcon,
  BUS: BusIcon,
  TRAM: TramIcon,
  METRO: MetroIcon,
  BOAT: BoatIcon,
  CABLE: CableIcon,
  OTHER: OtherIcon,
}

/**
 * Maps a counted {@link ModeClass} to its glyph (D-11). The `Record` is exhaustive over
 * `ModeClass`, so a new mode would fail to compile until a glyph is added.
 */
export function ModeIcon({ mode, ...props }: { mode: ModeClass } & IconProps) {
  const Glyph = MODE_ICON[mode]
  return <Glyph {...props} />
}

/**
 * Chooses a glyph from `Station.icon` (train/tram/bus), defaulting to a generic
 * map pin when the type is absent or unrecognised (D-03 name+icon floor).
 */
export function StationTypeIcon({
  icon,
  size = 20,
  className = 'text-slate-500',
  ...rest
}: IconProps & { icon?: string | null }) {
  const props = { size, className, ...rest }
  switch ((icon ?? '').toLowerCase()) {
    case 'train':
      return <TrainIcon {...props} />
    case 'tram':
      return <TramIcon {...props} />
    case 'bus':
      return <BusIcon {...props} />
    default:
      return <PinIcon {...props} />
  }
}

/** Magnifier glyph for the Search button / input affordance. */
export function SearchIcon({
  size = 20,
  className = 'text-current',
  ...rest
}: IconProps) {
  return (
    <svg {...baseProps({ size, className, ...rest })}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

/** Spinning loader glyph shown on the Search button while a search is in flight. */
export function Spinner({ size = 20, className = 'text-current', ...rest }: IconProps) {
  return (
    <svg {...baseProps({ size, className: `animate-spin ${className}`, ...rest })}>
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  )
}
