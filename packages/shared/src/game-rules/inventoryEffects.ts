import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { ItemId } from "#shared/domain/world/Item.ts"
import type { ItemLocation, LocatedItem, OutputOwnership } from "#shared/domain/world/warehouse.ts"

export type ItemTransfer = {
  type: "transferItem"
  itemId: ItemId
  from: ItemLocation
  to: ItemLocation
  ownerPlayerId: PlayerId | null
  delivery?: { turn: number; playerId: PlayerId }
  claim?: { type: "item"; itemId: ItemId }
}
export type InventoryEffect = ItemTransfer | { type: "refineItems"; itemIds: ItemId[]; item: Extract<LocatedItem, { type: "ALLOY" }> }

export function outputOwner(output: OutputOwnership, playerId: PlayerId): PlayerId | null {
  return output === "owner" ? playerId : null
}
