import { cn } from "cn"
import { Check, ChevronsRight, Undo2 } from "lucide-react"
import type { ReactElement } from "react"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { formatTurnStatus } from "@/lib/formatTurnStatus.ts"

export function TurnButton({
  turn,
  status,
  countdown,
  deadline,
  ready,
  participants,
  isLockedIn,
  disabled,
  isPending,
  onToggle,
  refresh,
}: {
  turn: number
  status: TurnStatus
  countdown: Temporal.Duration
  deadline: string
  ready: number
  participants: number
  isLockedIn: boolean
  disabled: boolean
  isPending: boolean
  onToggle: () => void
  refresh?: ReactElement | null
}): ReactElement {
  const waiting = status === TurnStatus.COLLECTING_ACTIONS && isLockedIn
  return (
    <div className="flex items-center gap-3 text-[13px] font-semibold whitespace-nowrap tabular-nums max-[820px]:flex-col max-[820px]:gap-1 max-sm:text-[11px] min-[1250px]:gap-6">
      <div className="grid justify-items-center gap-0.5">
        <div className="flex items-center gap-3 max-sm:gap-1">
          <span className="font-bold tracking-[0.12em] uppercase">Turn {turn}</span>
          <span
            role="timer"
            title={deadline}
            className="text-2xl font-bold tracking-wider text-[#ffce68] max-[1100px]:text-xl max-sm:text-base"
          >
            {formatCountdown(countdown)}
          </span>
        </div>
        <TurnStatusBadge status={status} waiting={waiting} />
      </div>
      <div className="h-10 w-px bg-linear-to-b from-transparent via-slate-500 to-transparent max-[820px]:hidden" />
      <div className="grid w-[155px] gap-1 text-center max-sm:w-[38vw] max-sm:max-w-[155px]">
        {refresh ?? (
          <button
            type="button"
            className={cn(
              "pointer-events-auto flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md border text-base font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-default disabled:opacity-60 max-sm:gap-1 max-sm:text-xs",
              waiting
                ? "border-slate-600 bg-[#1b2936] text-slate-200 enabled:hover:bg-slate-700"
                : "border-transparent bg-[#71e5d1] text-teal-950 enabled:hover:bg-teal-200",
            )}
            aria-pressed={waiting}
            aria-busy={isPending}
            disabled={disabled || isPending}
            onClick={onToggle}
          >
            {waiting ? (
              <>
                Cancel lock in <Undo2 aria-hidden className="size-4" />
              </>
            ) : (
              <>
                Lock in <ChevronsRight aria-hidden className="ml-2 size-5" />
              </>
            )}
          </button>
        )}
        <span aria-live="polite" className="text-slate-300">
          <strong className="text-slate-200">
            {ready} of {participants}
          </strong>{" "}
          ready
        </span>
      </div>
    </div>
  )
}

function TurnStatusBadge({ status, waiting }: { status: TurnStatus; waiting: boolean }): ReactElement {
  if (waiting) {
    return (
      <span className="flex items-center gap-1 text-teal-300">
        <Check aria-hidden className="size-4" /> Waiting for next turn
      </span>
    )
  }
  return (
    <span className="flex items-center gap-2 text-sky-200">
      {status === TurnStatus.COLLECTING_ACTIONS && <span className="size-1.5 rounded-full bg-sky-400" />}
      {formatTurnStatus(status)}
    </span>
  )
}

function formatCountdown(duration: Temporal.Duration): string {
  const countdown = duration.round({ largestUnit: "hours" })
  return [countdown.hours, countdown.minutes, countdown.seconds].map((value) => value.toString().padStart(2, "0")).join(":")
}
