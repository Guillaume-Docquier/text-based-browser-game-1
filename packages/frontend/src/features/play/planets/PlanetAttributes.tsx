import type { PlanetView } from "@api-types"
import { cn } from "cn"
import { Clock } from "lucide-react"
import type { ReactElement } from "react"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { observationLabel } from "../observationLabel.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { formatOutput, remainingDeposit, type PlanetOutput } from "./planetOutput.ts"

export function PlanetAttributes({
  planet,
  output,
  capacity,
  used,
}: {
  planet: PlanetView
  output: PlanetOutput
  capacity: number
  used: number | undefined
}): ReactElement {
  const { worldView } = usePlayGameContext()
  return (
    <section
      aria-label="Planet attributes"
      className="min-w-0 rounded-xl border bg-card px-5 py-3 text-card-foreground shadow-xl wrap-anywhere @3xl:overflow-y-auto"
    >
      {planet.state === ObservationState.EXPLORED && (
        <p className="mt-2 flex items-center gap-2 text-sm font-medium">
          <Clock aria-hidden className="size-4 shrink-0" />
          {observationLabel(planet.observedTurn, worldView.turn)}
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
    <dl className="divide-y">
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
