import type { SVGProps } from 'react'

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
