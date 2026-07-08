export interface SwapButtonProps {
  onClick: () => void
  disabled?: boolean
}

/**
 * Circular icon button that swaps From/To (D-10). Presentational only — the
 * actual reducer SWAP is wired in 03-03. Meets the 44px touch-target minimum.
 */
export function SwapButton({ onClick, disabled = false }: SwapButtonProps) {
  return (
    <button
      type="button"
      aria-label="Swap start and destination"
      disabled={disabled}
      onClick={onClick}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 ring-1 ring-slate-200 outline-none transition-colors hover:bg-slate-50 hover:text-[#C50000] focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2 active:scale-95 disabled:opacity-50"
    >
      <svg
        width={20}
        height={20}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        focusable={false}
        className="rotate-90"
      >
        <path d="M7 4v16M7 4 3 8M7 4l4 4" />
        <path d="M17 20V4M17 20l4-4M17 20l-4-4" />
      </svg>
    </button>
  )
}
