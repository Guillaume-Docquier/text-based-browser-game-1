import type { ReactElement } from "react"

export function CreditBalance({ available, total }: { available: number; total: number }): ReactElement {
  return (
    <div className="w-36 max-w-full text-right">
      <div className="text-xs font-medium text-muted-foreground">Credits</div>
      <div className="whitespace-nowrap font-semibold tabular-nums">
        <span className="text-2xl text-teal-300">${available}</span> <span className="text-xs text-muted-foreground">of</span> ${total}
      </div>
      <div
        role="meter"
        aria-label="Available credits"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={available}
        aria-valuetext={`${available} of ${total} credits available`}
        className="mt-1 h-1 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full bg-teal-300" style={{ width: `${total === 0 ? 0 : (available / total) * 100}%` }} />
      </div>
    </div>
  )
}
