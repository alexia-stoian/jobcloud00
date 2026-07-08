import { useId, useState, type KeyboardEvent } from 'react'
import type { Station } from '../../api/types.ts'
import { useStationAutocomplete } from './useStationAutocomplete.ts'
import { StationTypeIcon } from './icons.tsx'

export interface StationInputProps {
  label: string
  selectedStation: Station | null
  onSelect: (station: Station | null) => void
  /** Stable id used to associate the label and derive listbox/option ids. */
  inputId: string
  placeholder?: string
}

const STATUS_MESSAGE: Record<string, string> = {
  loading: 'Searching…',
  empty: 'No stations found',
  error: "Couldn't load suggestions. Try again.",
  'min-chars': 'Type at least 2 letters to search',
}

/**
 * Accessible WAI-ARIA combobox-with-listbox popup over station autocomplete.
 * Emits the whole `Station` on selection so the parent stores the stable
 * `Station.id` (D-06), never the free-text input value.
 */
export function StationInput({
  label,
  selectedStation,
  onSelect,
  inputId,
  placeholder,
}: StationInputProps) {
  const [text, setText] = useState(selectedStation?.name ?? '')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [prevSelectedId, setPrevSelectedId] = useState(
    selectedStation?.id ?? null,
  )
  const [prevSelectedName, setPrevSelectedName] = useState(
    selectedStation?.name ?? '',
  )
  const uid = useId()
  const listboxId = `${inputId}-listbox`
  const optionId = (index: number) => `${inputId}-opt-${index}`

  // Reflect an externally-set selection (e.g. a reducer SWAP) in the display
  // text using the render-phase "adjust state on prop change" pattern — no
  // effect, no cascading render.
  const currentSelectedId = selectedStation?.id ?? null
  if (currentSelectedId !== prevSelectedId) {
    setPrevSelectedId(currentSelectedId)
    setPrevSelectedName(selectedStation?.name ?? '')
    if (selectedStation?.name) {
      // A new station arrived from the parent — mirror it in the field.
      setText(selectedStation.name)
    } else if (text === prevSelectedName) {
      // The selection was cleared externally (e.g. a SWAP left this side
      // empty) and the field still shows the old resolved name, so clear it.
      // If the text differs, the user is mid-typing — leave it untouched.
      setText('')
    }
  }

  const { suggestions, status } = useStationAutocomplete(text)

  const hasResults = status === 'success' && suggestions.length > 0
  const showDropdown = open && text.trim().length >= 1

  function selectStation(station: Station) {
    onSelect(station)
    setText(station.name ?? '')
    setOpen(false)
    setActiveIndex(-1)
  }

  function handleChange(value: string) {
    setText(value)
    setActiveIndex(-1)
    setOpen(value.trim().length >= 1)
    if (selectedStation && value !== selectedStation.name) {
      onSelect(null)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (!hasResults) return
        if (!open) setOpen(true)
        setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        if (!hasResults) return
        setActiveIndex((i) => Math.max(i - 1, 0))
        break
      case 'Enter':
        if (open && activeIndex >= 0 && suggestions[activeIndex]) {
          event.preventDefault()
          selectStation(suggestions[activeIndex])
        }
        break
      case 'Escape':
        if (open) {
          setOpen(false)
          setActiveIndex(-1)
        } else if (text.length > 0) {
          setText('')
          onSelect(null)
        }
        break
      case 'Tab':
        setOpen(false)
        setActiveIndex(-1)
        break
      default:
        break
    }
  }

  const activeDescendant =
    showDropdown && activeIndex >= 0 ? optionId(activeIndex) : undefined

  return (
    <div className="relative">
      <label
        htmlFor={inputId}
        className="mb-1 block text-[14px] font-semibold leading-tight text-slate-900"
      >
        {label}
      </label>
      <input
        id={inputId}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showDropdown}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendant}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => text.trim().length >= 1 && setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        className="h-11 w-full rounded-lg border border-slate-200 bg-white px-4 text-[16px] text-slate-900 outline-none focus:ring-2 focus:ring-[#EB0000] focus:ring-offset-2"
      />

      <div aria-live="polite" className="sr-only">
        {showDropdown && status !== 'success' ? STATUS_MESSAGE[status] ?? '' : ''}
      </div>

      {showDropdown && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {hasResults &&
            suggestions.map((station, index) => (
              <li
                key={station.id ?? `${uid}-${index}`}
                id={optionId(index)}
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectStation(station)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`flex min-h-11 cursor-pointer items-center gap-2 px-4 py-2 text-[16px] text-slate-900 ${
                  index === activeIndex
                    ? 'border-l-2 border-[#EB0000] bg-slate-50'
                    : 'border-l-2 border-transparent'
                }`}
              >
                <StationTypeIcon icon={station.icon ?? null} />
                <span>{station.name}</span>
              </li>
            ))}

          {status === 'min-chars' && (
            <li className="px-4 py-2 text-[16px] text-slate-500" aria-disabled>
              {STATUS_MESSAGE['min-chars']}
            </li>
          )}
          {status === 'loading' && (
            <li className="px-4 py-2 text-[16px] text-slate-500" aria-disabled>
              {STATUS_MESSAGE.loading}
            </li>
          )}
          {status === 'empty' && (
            <li className="px-4 py-2 text-slate-500" aria-disabled>
              <span className="block text-[16px] text-slate-900">
                {STATUS_MESSAGE.empty}
              </span>
              <span className="block text-[14px]">
                Check the spelling or try a nearby stop.
              </span>
            </li>
          )}
          {status === 'error' && (
            <li className="px-4 py-2 text-[16px] text-[#B80000]" aria-disabled>
              {STATUS_MESSAGE.error}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
