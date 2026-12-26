import type { PlanetView } from "@api-types"
import { cn } from "cn"
import { Clock } from "lucide-react"
import type { ReactElement } from "react"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { observationLabel, planetName } from "../observationLabel.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { formatOutput, remainingDeposit, type PlanetOutput } from "./planetOutput.ts"

export function PlanetAttributes({
  planet,
  ownerName,
  output,
  capacity,
  used,
}: {
  planet: PlanetView
  output: PlanetOutput
  ownerName: string | undefined
  capacity: number
  used: number | undefined
}): ReactElement {
  const { worldView } = usePlayGameContext()
  const unknown = planet.state === ObservationState.UNKNOWN
  return (
    <section aria-label="Planet attributes" className="min-w-0 bg-background p-5 wrap-anywhere">
      <h1 className="font-heading text-2xl font-semibold">{planetName(planet)}</h1>
      {planet.state === ObservationState.EXPLORED && (
        <p className="mt-2 flex items-center gap-2 text-sm font-medium">
          <Clock aria-hidden className="size-4 shrink-0" />
          {observationLabel(planet.observedTurn, worldView.turn)}
        </p>
      )}
      {planet.state === ObservationState.VISIBLE ? (
        <p className="mt-1 text-sm text-muted-foreground">{ownerName === undefined ? "Unclaimed" : `Owned by ${ownerName}`}</p>
      ) : (
        <p className="mt-3 flex flex-wrap justify-between gap-x-2 text-sm text-muted-foreground">
          Owner <span className={cn(!unknown && "font-medium text-foreground")}>{unknown ? "Unknown" : (ownerName ?? "Unclaimed")}</span>
        </p>
      )}
      <PlanetFacts output={output} planet={planet} capacity={capacity} used={used} />
    </section>
  )
}

function PlanetFacts({
  planet,
  capacity,
  used,
  output,
}: {
  output: PlanetOutput
  planet: PlanetView
  capacity: number
  used: number | undefined
}): ReactElement {
  const unknown = planet.state === ObservationState.UNKNOWN
  const facts = [
    ["Coordinates", planet.coordinates],
    ["Size", formatCategory(planet.size)],
    ["Area", unknown ? `${planet.areaMin}–${planet.areaMax}` : planet.area],
    ["Biome", unknown ? "Unknown" : formatCategory(planet.biome)],
    ["Metal density", unknown ? "Unknown" : planet.metalDensity],
    ["Remaining deposit", unknown ? "Unknown" : remainingDeposit(planet)],
    ["Construction capacity", unknown ? "Unknown" : used === undefined ? capacity : `${used} / ${capacity} used`],
    ...outputFacts(output),
  ]
  return (
    <dl className="mt-5 divide-y border-t">
      {facts.map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-x-2 py-2 text-sm">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className={cn("font-medium tabular-nums", value === "Unknown" && "text-muted-foreground")}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function formatCategory(category: string): string {
  return category.charAt(0) + category.slice(1).toLowerCase()
}

function outputFacts(output: PlanetOutput): string[][] {
  const facts: string[][] = []
  if (output.metalProduction !== undefined) {
    facts.push(["Metal production", formatOutput(output.metalProduction, "metal")])
  }
  if (output.income !== undefined) {
    facts.push(["Income", formatOutput(output.income, "credits")])
  }
  return facts
}
