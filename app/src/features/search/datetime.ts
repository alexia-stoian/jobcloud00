/**
 * Formats a Date as a local-time `YYYY-MM-DDTHH:mm` string suitable as the value
 * of a native `<input type="datetime-local">` (D-08). Seconds/ms are dropped
 * (rounded down to the current minute) and every field is zero-padded. Accepts an
 * injected `Date` so callers/tests are deterministic — the pure formatting logic
 * never reads the clock itself.
 */
export function nowDatetimeLocal(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const year = now.getFullYear()
  const month = pad(now.getMonth() + 1)
  const day = pad(now.getDate())
  const hours = pad(now.getHours())
  const minutes = pad(now.getMinutes())
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

/**
 * Like {@link nowDatetimeLocal} but pins the time to `00:00` while keeping today's
 * date — the app's initial "Leave at" default so a fresh visit always starts the
 * day at midnight. The "Now" button seeds the real current time on demand.
 */
export function midnightDatetimeLocal(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const year = now.getFullYear()
  const month = pad(now.getMonth() + 1)
  const day = pad(now.getDate())
  return `${year}-${month}-${day}T00:00`
}
