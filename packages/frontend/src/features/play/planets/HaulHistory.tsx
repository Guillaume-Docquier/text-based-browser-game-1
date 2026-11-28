import type { GameDetails } from "@api-types"
import type { ReactElement } from "react"
import type { Item } from "shared/domain/world/Item.ts"

export function HaulHistory({ legs, players }: { legs: Item["haulHistory"]; players: GameDetails["players"] }): ReactElement {
  return (
    <section aria-label="Hauling history" className="mt-2 text-sm">
      <h4 className="font-medium">Hauling history</h4>
      {legs.length === 0 ? (
        <p className="text-muted-foreground">No recorded hauling</p>
      ) : (
        <ol className="list-inside list-decimal">
          {legs.map((leg) => (
            <li key={leg.turn}>
              Turn {leg.turn} · {players.find((p) => p.id === leg.playerId)?.alias ?? leg.playerId} · {leg.distance} LY
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
