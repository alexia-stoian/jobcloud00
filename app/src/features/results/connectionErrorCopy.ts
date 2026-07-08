import { ApiError } from '../../api/client.ts'

/**
 * Pure mapper from a query failure to friendly, user-facing copy (D-04). Only the
 * error *cause* is distinguished as far as it changes the message: a 429/quota case
 * hints "too many requests", a network case hints connectivity, and everything else
 * (4xx, 5xx, parse, non-ApiError, non-Error) falls through to a single generic line.
 *
 * NEVER interpolates `error.message`, `error.status`, or `error.kind` — no raw internals
 * or status codes leak to the UI (D-04 no-leak). Never throws on non-ApiError input.
 */
export function connectionErrorCopy(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.kind === 'http' && error.status === 429) {
      return 'Too many requests right now — please try again in a moment.'
    }
    if (error.kind === 'network') {
      return "We couldn't reach the timetable service. Check your connection and try again."
    }
  }
  return "Couldn't load connections. Please try again."
}
