import type { ReactElement } from "react"
import { formatCredits } from "@/lib/formatCredits.ts"

type CreditDraft = { cost: number; remaining: string; affordable: boolean }

export function CreditBalance({
  available,
  total,
  draft,
}: {
  available: string
  total: string
  draft?: CreditDraft | undefined
}): ReactElement {
  const settled = formatCredits(total)
  const spendable = formatCredits(available)
  const deduction = draft !== undefined && draft.cost > 0 ? draft : undefined
  const description =
    deduction === undefined
      ? ""
      : deduction.affordable
        ? `. Draft would spend ${formatCredits(deduction.cost)}, leaving ${formatCredits(deduction.remaining)}.`
        : `. Draft would spend ${formatCredits(deduction.cost)}. Insufficient credits.`
  const share = (amount: string | number): number => (Number(total) === 0 ? 0 : (Number(amount) / Number(total)) * 100)
  const remainingShare = deduction === undefined ? share(available) : deduction.affordable ? share(deduction.remaining) : 0
  return (
    <div className="w-36 max-w-full text-right sm:w-max sm:min-w-36">
      <div className="text-xs font-medium text-muted-foreground">Credits</div>
      <div className="break-all font-semibold tabular-nums">
        <span className="text-2xl text-teal-300">${spendable}</span> <span className="text-xs text-muted-foreground">of</span> $
        <data aria-label="Credits" value={total}>
          {settled}
        </data>
      </div>
      <div
        role="meter"
        aria-label="Available credits"
        aria-valuemin={0}
        aria-valuemax={Number(total)}
        aria-valuenow={Number(available)}
        aria-valuetext={`${spendable} of ${settled} credits available${description}`}
        className="mt-1 flex h-1 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full bg-teal-300" style={{ width: `${remainingShare}%` }} />
        {deduction !== undefined && (
          <div className="h-full bg-amber-300" style={{ width: `${Math.min(share(available), share(deduction.cost))}%` }} />
        )}
      </div>
      {deduction !== undefined && (
        <div className="mt-1 break-words text-xs font-medium text-amber-300">
          Draft −${formatCredits(deduction.cost)} ·{" "}
          {deduction.affordable ? `$${formatCredits(deduction.remaining)} left` : "insufficient credits"}
        </div>
      )}
    </div>
  )
}
