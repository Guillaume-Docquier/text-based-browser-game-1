import type { ReactElement } from "react"

type CreditBalanceProps = {
  total: number
  committed: number
  preview: number
}

export function CreditBalance({ total, committed, preview }: CreditBalanceProps): ReactElement {
  const available = total - committed
  const balanceText = `${available} of ${total} credits available`
  const changeText = preview > 0 ? `${preview} refunded` : `${-preview} drafted`
  const remaining = available + Math.min(preview, 0)

  return (
    <div className="w-max min-w-[min(226px,100%)] max-w-full">
      <div className="font-semibold tabular-nums @max-[160px]:text-xs">
        <span className="text-2xl @max-[190px]:text-xl @max-[160px]:text-base">
          <span className="text-sky-300">${available.toLocaleString("en-US")}</span>
          {preview !== 0 && (
            <span className={preview > 0 ? "text-green-400" : "text-destructive"}>
              {" "}
              {preview.toLocaleString("en-US", { signDisplay: "always" })}
            </span>
          )}
        </span>{" "}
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
        aria-valuetext={preview === 0 ? balanceText : `${balanceText}, ${changeText}`}
        className="mt-1 flex h-1 overflow-hidden rounded-full bg-[#596d83]"
      >
        {total > 0 && (
          <>
            <div className="bg-sky-300" style={{ width: `${(remaining / total) * 100}%` }} />
            {preview !== 0 && (
              <div className={preview > 0 ? "bg-green-400" : "bg-destructive"} style={{ width: `${(Math.abs(preview) / total) * 100}%` }} />
            )}
          </>
        )}
      </div>
    </div>
  )
}
