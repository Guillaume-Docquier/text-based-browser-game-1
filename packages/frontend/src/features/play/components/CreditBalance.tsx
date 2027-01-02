import type { ReactElement } from "react"

type CreditBalanceProps = {
  total: number
  committed: number
  drafted: number
}

export function CreditBalance({ total, committed, drafted }: CreditBalanceProps): ReactElement {
  const available = total - committed
  const balanceText = `${available} of ${total} credits available`

  return (
    <div className="w-max min-w-[min(226px,100%)] max-w-full">
      <div className="font-semibold tabular-nums @max-[160px]:text-xs">
        <span className="text-2xl @max-[190px]:text-xl @max-[160px]:text-base text-sky-300">${available.toLocaleString("en-US")}</span>{" "}
        {drafted > 0 && (
          <span className="text-2xl @max-[190px]:text-xl @max-[160px]:text-base text-destructive">-{drafted.toLocaleString("en-US")} </span>
        )}
        <span className="whitespace-nowrap">
          <span className="text-xs text-muted-foreground">of</span> ${total.toLocaleString("en-US")}
        </span>
      </div>
      <div
        role="meter"
        aria-label="Available credits"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={available}
        aria-valuetext={drafted > 0 ? `${balanceText}, ${drafted} drafted` : balanceText}
        className="mt-1 h-1 overflow-hidden rounded-full bg-muted"
      >
        <div className="flex h-full justify-end bg-sky-300" style={{ width: `${total === 0 ? 0 : (available / total) * 100}%` }}>
          {drafted > 0 && available > 0 && (
            <div className="h-full max-w-full bg-destructive" style={{ width: `${(drafted / available) * 100}%` }} />
          )}
        </div>
      </div>
    </div>
  )
}
