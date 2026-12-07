import type { GameDetails } from "@api-types"
import type { ReactElement } from "react"
import { ownerLabel, type InventoryRow } from "./inventoryProjection.ts"

export function InventoryItemStatus({ row, players }: { row: InventoryRow; players: GameDetails["players"] }): ReactElement {
  const { item, change, available } = row
  return (
    <span className="mt-0.5 block space-x-2 text-xs leading-relaxed wrap-anywhere">
      {item.location.kind !== "sun" && <span className="text-muted-foreground">{ownerLabel(item.ownerPlayerId, players)}</span>}
      {change !== undefined && (
        <span className="font-semibold">
          {change.status} · {change.description}
        </span>
      )}
      {item.location.kind === "sun" ? (
        <span className="text-muted-foreground">Pickup unavailable</span>
      ) : change?.incoming === true ? (
        <span className="text-muted-foreground">Unavailable this turn</span>
      ) : change === undefined && available !== undefined ? (
        <span className={available ? "font-semibold text-primary" : "text-muted-foreground"}>
          {available ? "Available" : "Unavailable this turn"}
        </span>
      ) : null}
    </span>
  )
}

export function inventoryCount(rows: readonly InventoryRow[]): string {
  const incoming = rows.filter((row) => row.change?.incoming === true).length
  return incoming === 0 ? String(rows.length) : rows.length - incoming + " + " + incoming + " incoming"
}
