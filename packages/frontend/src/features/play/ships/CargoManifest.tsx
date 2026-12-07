import type { GameDetails } from "@api-types"
import type { ReactElement } from "react"
import { itemName, makerOf } from "shared/domain/world/Item.ts"
import { inventoryCount, InventoryItemStatus } from "../InventoryItemStatus.tsx"
import type { InventoryRow } from "../inventoryProjection.ts"
import { AlloyComponents } from "../planets/AlloyComponents.tsx"
import { HaulHistory } from "../planets/HaulHistory.tsx"
export function CargoManifest({ rows, players }: { rows: readonly InventoryRow[]; players: GameDetails["players"] }): ReactElement | null {
  if (rows.length === 0) {
    return null
  }
  return (
    <details className="mt-2 min-w-0 text-sm">
      <summary className="cursor-pointer font-medium">Cargo manifest · {inventoryCount(rows)}</summary>
      <ul aria-label="Cargo items" className="mt-2 space-y-2">
        {rows.map((row) => {
          const { item } = row
          return (
            <li key={item.id}>
              <p className="break-all font-medium">
                {itemName(item.type)} {item.id}
              </p>
              <InventoryItemStatus row={row} players={players} />
              <p className="break-words text-muted-foreground">
                Mass {item.mass} · {item.type === "METAL" ? "Producer" : "Refinery owner"}{" "}
                {players.find((p) => p.id === makerOf(item))?.alias ?? makerOf(item)} · Turn {item.producedTurn} · {item.originPlanetId} ·
                Hex {item.originSite + 1}
              </p>
              <HaulHistory legs={item.haulHistory} players={players} />
              {item.type === "ALLOY" && <AlloyComponents components={item.components} players={players} />}
            </li>
          )
        })}
      </ul>
    </details>
  )
}
