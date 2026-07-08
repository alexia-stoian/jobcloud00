/**
 * Phase 10 deletable browser download helper: lives only under `features/calendar/`, so removing
 * that folder and the DetailPanel button wire-in deletes the calendar export feature.
 */
export function downloadIcs(filename: string, icsContent: string): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return

  const objectUrlApi = globalThis.URL
  if (!objectUrlApi.createObjectURL || !objectUrlApi.revokeObjectURL) return

  const blob = new Blob([icsContent], { type: 'text/calendar' })
  const href = objectUrlApi.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.download = filename
  anchor.style.display = 'none'

  try {
    document.body.append(anchor)
    anchor.click()
  } finally {
    anchor.remove()
    objectUrlApi.revokeObjectURL(href)
  }
}
