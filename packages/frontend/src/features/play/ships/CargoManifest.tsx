import type { GameDetails } from "@api-types"
import type { ReactElement } from "react"
import type { Item } from "shared/domain/world/Item.ts"
import { HaulHistory } from "../planets/HaulHistory.tsx"
export function CargoManifest({ cargo, players }: { cargo: readonly Item[]; players: GameDetails["players"] }): ReactElement | null {
  if (cargo.length === 0) {
    return null
  }
  return (
    <details className="mt-2 min-w-0 text-sm">
      <summary className="cursor-pointer font-medium">Cargo manifest · {cargo.length}</summary>
      <ul className="mt-2 space-y-2">
        {cargo.map((item) => (
          <li key={item.id}>
            <p className="break-all font-medium">Metal {item.id}</p>
            <p className="break-words text-muted-foreground">
              Mass {item.mass} · Producer {players.find((p) => p.id === item.producerPlayerId)?.alias ?? item.producerPlayerId} · Turn{" "}
              {item.producedTurn} · {item.originPlanetId} · Hex {item.originSite + 1}
            </p>
            <HaulHistory legs={item.haulHistory} players={players} />
          </li>
        ))}
      </ul>
    </details>
  )
}
