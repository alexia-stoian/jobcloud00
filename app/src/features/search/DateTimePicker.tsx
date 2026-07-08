export interface DateTimePickerProps {
  value: string
  onChange: (value: string) => void
  /** Stable id used to associate the visible label with the input. */
  inputId: string
  label?: string
  /** Native input type — `datetime-local` (default), `date`, or `time`. */
  type?: 'datetime-local' | 'date' | 'time'
}

/**
 * Controlled native date/time `<input>` (D-08). Reflects `value` and emits
 * `onChange`; the default-to-now behaviour is provided by the reducer that
 * seeds the initial value with `nowDatetimeLocal()` in 03-03.
 */
export function DateTimePicker({
  value,
  onChange,
  inputId,
  label = 'When',
  type = 'datetime-local',
}: DateTimePickerProps) {
  return (
    <div className="flex flex-col">
      <label
        htmlFor={inputId}
        className="mb-1 block text-[14px] font-semibold leading-tight text-slate-900"
      >
        {label}
      </label>
      <input
        id={inputId}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-lg border border-slate-200 bg-white px-4 text-[16px] text-slate-900 outline-none focus:ring-2 focus:ring-[#EB0000] focus:ring-offset-2"
      />
    </div>
  )
}
