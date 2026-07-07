import { useRef, type KeyboardEvent } from 'react'

export interface LeaveArriveToggleProps {
  value: 0 | 1
  onChange: (value: 0 | 1) => void
  label?: string
}

const OPTIONS: { value: 0 | 1; label: string }[] = [
  { value: 0, label: 'Leave at' },
  { value: 1, label: 'Arrive by' },
]

/**
 * Segmented two-option control mapping to `isArrivalTime` (0 = Leave at,
 * 1 = Arrive by, D-09). Implemented as a `role="radiogroup"` of two
 * `role="radio"` buttons with ←/→ arrow navigation.
 */
export function LeaveArriveToggle({
  value,
  onChange,
  label = 'Time mode',
}: LeaveArriveToggleProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function focusAndSelect(next: 0 | 1) {
    onChange(next)
    refs.current[next]?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      focusAndSelect(value === 0 ? 1 : 0)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      focusAndSelect(value === 1 ? 0 : 1)
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-lg bg-slate-100 p-1 focus-within:ring-2 focus-within:ring-[#EB0000] focus-within:ring-offset-2"
    >
      {OPTIONS.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            ref={(el) => {
              refs.current[option.value] = el
            }}
            onClick={() => onChange(option.value)}
            onKeyDown={handleKeyDown}
            className={`rounded-md px-3 py-1.5 text-[14px] font-semibold outline-none transition-colors ${
              active
                ? 'bg-[#EB0000] text-white'
                : 'bg-transparent text-slate-700'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
