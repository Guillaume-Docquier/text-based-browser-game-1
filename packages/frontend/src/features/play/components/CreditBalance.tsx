import { Coins, Hexagon } from "lucide-react"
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
      <div className="flex flex-wrap items-center gap-x-2 font-bold tabular-nums max-sm:gap-x-1">
        <span className="relative mr-1 grid size-9 place-items-center text-teal-300 max-sm:size-6">
          <Hexagon aria-hidden className="absolute size-full fill-teal-300/10 opacity-60" strokeWidth={1.5} />
          <Coins aria-hidden className="size-1/2" />
        </span>
        <span className="text-2xl text-teal-300 max-sm:text-base">{available.toLocaleString("en-US")}</span>
        {drafted > 0 && <span className="text-2xl text-red-400 max-sm:text-base">-{drafted.toLocaleString("en-US")}</span>}
        <span className="text-xs text-muted-foreground">of</span>
        <span className="text-white max-sm:text-sm">{total.toLocaleString("en-US")}</span>
      </div>
      <div
        role="meter"
        aria-label="Available credits"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={available}
        aria-valuetext={drafted > 0 ? `${balanceText}, ${drafted} drafted` : balanceText}
        className="mt-1 h-1 overflow-hidden rounded-full bg-neutral-800"
      >
        <div className="flex h-full justify-end bg-teal-300" style={{ width: `${total === 0 ? 0 : (available / total) * 100}%` }}>
          {drafted > 0 && available > 0 && (
            <div className="h-full max-w-full bg-red-400" style={{ width: `${(drafted / available) * 100}%` }} />
          )}
        </div>
      </div>
    </div>
  )
}
