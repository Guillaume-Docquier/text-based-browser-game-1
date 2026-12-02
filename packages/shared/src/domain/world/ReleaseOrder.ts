import { z } from "zod"
import type { PlayerId } from "../players/PlayerId.ts"
import { ItemIdSchema, Pile, type Item, type ItemId } from "./Item.ts"
import { PlanetIdSchema, type PlanetId } from "./planets/PlanetId.ts"

export const ReleaseOrderSchema = z.object({ id: z.uuid(), planetId: PlanetIdSchema, itemIds: z.array(ItemIdSchema).min(1) })
export type ReleaseOrder = z.infer<typeof ReleaseOrderSchema>
export type ReleaseSelection = Pick<ReleaseOrder, "planetId" | "itemIds"> & { playerId: PlayerId }
export type ReleaseItem = Pick<Item, "id" | "producedTurn"> & { planetId: PlanetId | null; pile: Pile | null }
export type DropOffInventory<T extends ReleaseItem = ReleaseItem> = Readonly<{
  owner: PlayerId | null | undefined
  turn: number
  items: ReadonlyMap<ItemId, T>
  committed: ReadonlySet<ItemId>
}>

export function canReleaseItems(order: ReleaseSelection, { owner, turn, items, committed }: DropOffInventory): boolean {
  return (
    owner === order.playerId &&
    order.itemIds.length > 0 &&
    new Set(order.itemIds).size === order.itemIds.length &&
    order.itemIds.every((id) => {
      const item = items.get(id)
      return item?.planetId === order.planetId && item.pile === Pile.DROP_OFF && item.producedTurn < turn && !committed.has(id)
    })
  )
}
