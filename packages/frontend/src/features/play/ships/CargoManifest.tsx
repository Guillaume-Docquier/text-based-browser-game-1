import type { GameDetails } from "@api-types"
import type { ReactElement } from "react"
import { itemName, makerOf, type Item } from "shared/domain/world/Item.ts"
import { AlloyComponents } from "../planets/AlloyComponents.tsx"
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
            <p className="break-all font-medium">
              {itemName(item.type)} {item.id}
            </p>
            <p className="break-words text-muted-foreground">
              Mass {item.mass} · {item.type === "METAL" ? "Producer" : "Refinery owner"}{" "}
              {players.find((p) => p.id === makerOf(item))?.alias ?? makerOf(item)} · Turn {item.producedTurn} · {item.originPlanetId} · Hex{" "}
              {item.originSite + 1}
            </p>
            <HaulHistory legs={item.haulHistory} players={players} />
            {item.type === "ALLOY" && <AlloyComponents components={item.components} players={players} />}
          </li>
        ))}
      </ul>
    </details>
  )
}
