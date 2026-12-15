import type { Planet } from "@api-types"
import type { ReactElement } from "react"
import { metalProduction, remainingDeposit } from "./planetMetal.ts"

export function PlanetAttributes({
  planet,
  ownerName,
  capacity,
  used,
}: {
  planet: Planet
  ownerName: string | undefined
  capacity: number
  used: number | undefined
}): ReactElement {
  const facts = [
    ["Coordinates", planet.coordinates],
    ["Size", formatCategory(planet.size)],
    ["Biome", formatCategory(planet.biome)],
    ["Metal production", `${metalProduction(planet)} / turn`],
    ["Remaining deposit", remainingDeposit(planet)],
    ["Construction capacity", used === undefined ? capacity : `${used} / ${capacity} used`],
  ]
  return (
    <section aria-label="Planet attributes" className="min-w-0 bg-background p-5 wrap-anywhere">
      <h1 className="font-heading text-2xl font-semibold">{planet.name}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{ownerName === undefined ? "Unclaimed" : `Owned by ${ownerName}`}</p>
      <dl className="mt-5 divide-y border-t">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-2 py-3 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function formatCategory(category: string): string {
  return category.charAt(0) + category.slice(1).toLowerCase()
}
