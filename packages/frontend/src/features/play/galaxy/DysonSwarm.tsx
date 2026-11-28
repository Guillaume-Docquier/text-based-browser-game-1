import type { PlayerView } from "@api-types"
import type { ReactElement } from "react"

export function DysonSwarm({ swarm, hasSun = true }: { swarm: PlayerView["swarm"]; hasSun?: boolean }): ReactElement {
  const remaining = Math.max(0, swarm.target - swarm.progress)
  return (
    <section aria-label="Dyson swarm" className="space-y-2 rounded-xl border border-amber-300/35 bg-card px-5 py-4">
      <h2 className="font-heading text-lg font-semibold">Dyson swarm</h2>
      <dl className="flex gap-6 text-sm">
        <div>
          <dt className="text-muted-foreground">Progress</dt>
          <dd className="font-heading text-xl tabular-nums">{swarm.progress}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Target</dt>
          <dd className="font-heading text-xl tabular-nums">{swarm.target}</dd>
        </div>
      </dl>
      <p className="text-sm">{remaining === 0 ? "Target reached" : `${remaining} progress still needed`}</p>
      <p className="text-sm text-muted-foreground">
        {hasSun ? "Deliver to the Sun." : "This saved map has no Sun for deliveries."} Metal adds 1 progress and alloy adds 6.
      </p>
    </section>
  )
}
