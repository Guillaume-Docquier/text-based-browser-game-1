import { cn } from "cn"
import { Check, ChevronsRight, Undo2 } from "lucide-react"
import type { ReactElement } from "react"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { Button } from "@/components/button.tsx"
import { formatTurnStatus } from "@/lib/formatTurnStatus.ts"

type TurnStateProps = {
  status: TurnStatus
  isLockedIn: boolean
}

export function TurnTimer({
  turn,
  status,
  countdown,
  deadline,
  isLockedIn,
}: TurnStateProps & {
  turn: number
  countdown: Temporal.Duration
  deadline: string
}): ReactElement {
  const waiting = status === TurnStatus.COLLECTING_ACTIONS && isLockedIn
  return (
    <div className="grid justify-items-center gap-0.5 text-[13px] whitespace-nowrap tabular-nums max-sm:text-[11px]">
      <div className="flex items-center gap-3 max-sm:gap-1">
        <span className="tracking-[0.12em] text-muted-foreground uppercase">Turn {turn}</span>
        <span role="timer" title={deadline} className="text-2xl tracking-wider text-amber-300 max-[1100px]:text-xl max-sm:text-base">
          {formatCountdown(countdown)}
        </span>
      </div>
      <TurnStatusBadge status={status} waiting={waiting} />
    </div>
  )
}

export function TurnButton({
  status,
  ready,
  participants,
  isLockedIn,
  disabled,
  isPending,
  onToggle,
  refresh,
}: TurnStateProps & {
  ready: number
  participants: number
  disabled: boolean
  isPending: boolean
  onToggle: () => void
  refresh?: ReactElement | null
}): ReactElement {
  const waiting = status === TurnStatus.COLLECTING_ACTIONS && isLockedIn
  return (
    <div className="grid w-[155px] shrink-0 gap-1 text-center text-[13px] whitespace-nowrap tabular-nums max-sm:text-[11px] max-sm:w-[38vw] max-sm:max-w-[155px]">
      {refresh ?? (
        <Button
          type="button"
          className={cn(
            "h-9 cursor-pointer gap-2 rounded-md px-0 text-base font-semibold text-neutral-950 disabled:cursor-default disabled:opacity-60 max-sm:gap-1 max-sm:text-xs",
            waiting ? "bg-destructive hover:bg-destructive/85" : "bg-green-500 hover:bg-green-500/85",
          )}
          aria-pressed={waiting}
          aria-busy={isPending}
          disabled={disabled || isPending}
          onClick={onToggle}
        >
          {waiting ? (
            <>
              Cancel <Undo2 aria-hidden strokeWidth={2.5} className="size-4" />
            </>
          ) : (
            <>
              Lock in <ChevronsRight aria-hidden strokeWidth={2.5} className="ml-2 size-5" />
            </>
          )}
        </Button>
      )}
      <span aria-live="polite" className="text-muted-foreground">
        <span className="text-card-foreground">
          {ready} of {participants}
        </span>{" "}
        ready
      </span>
    </div>
  )
}

const turnStatusColor = {
  [TurnStatus.COLLECTING_ACTIONS]: "text-sky-200",
  [TurnStatus.AWAITING_PROCESSING]: "text-amber-100",
  [TurnStatus.PROCESSING]: "text-violet-100",
  [TurnStatus.COMPLETED]: "text-slate-200",
} as const satisfies Record<TurnStatus, string>

function TurnStatusBadge({ status, waiting }: { status: TurnStatus; waiting: boolean }): ReactElement {
  if (waiting) {
    return (
      <span className="flex items-center gap-1 text-green-500">
        <Check aria-hidden className="size-4" /> Waiting for next turn
      </span>
    )
  }
  return <span className={turnStatusColor[status]}>{formatTurnStatus(status)}</span>
}

function formatCountdown(duration: Temporal.Duration): string {
  const countdown = duration.round({ largestUnit: "hours" })
  return [countdown.hours, countdown.minutes, countdown.seconds].map((value) => value.toString().padStart(2, "0")).join(":")
}
