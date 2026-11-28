import { z } from "zod"
import type { PlayerId } from "../../players/PlayerId.ts"
import { ItemIdSchema, Pile, PileSchema, type ItemId } from "../Item.ts"
import { PlanetIdSchema, type PlanetId } from "../planets/PlanetId.ts"
import type { ReleaseItem } from "../ReleaseOrder.ts"
import { ShipIdSchema, type Ship } from "./Ship.ts"
export const LoadOrderSchema = z.object({
  id: z.uuid(),
  shipId: ShipIdSchema,
  planetId: PlanetIdSchema,
  items: z.array(z.object({ id: ItemIdSchema, pile: PileSchema })).min(1),
})
export type LoadOrder = z.infer<typeof LoadOrderSchema>
export type LoadShip = Pick<Ship, "id" | "ownerPlayerId" | "type" | "planetId"> & { freeSlots: number }
export function canLoadAt(
  ship: LoadShip | undefined,
  playerId: PlayerId,
  planetId: PlanetId,
  colonyOwner: PlayerId | null | undefined,
): boolean {
  return (
    ship !== undefined &&
    colonyOwner !== null &&
    colonyOwner !== undefined &&
    ship.planetId === planetId &&
    ship.ownerPlayerId === playerId &&
    ship.freeSlots > 0
  )
}
export function accessiblePile(pile: Pile, owner: boolean): boolean {
  return pile === Pile.PICKUP || owner
}
export function loadSelection(
  ids: readonly ItemId[],
  planetId: PlanetId,
  isOwner: boolean,
  turn: number,
  items: ReadonlyMap<ItemId, ReleaseItem>,
  committed: ReadonlySet<ItemId>,
  freeSlots: number,
): LoadOrder["items"] | undefined {
  if (ids.length === 0 || ids.length > freeSlots || new Set(ids).size !== ids.length) {
    return undefined
  }
  const selected: LoadOrder["items"] = []
  for (const id of ids.toSorted()) {
    const item = items.get(id)
    if (
      item === undefined ||
      item.pile === null ||
      item.planetId !== planetId ||
      item.producedTurn >= turn ||
      !accessiblePile(item.pile, isOwner) ||
      committed.has(id)
    ) {
      return undefined
    }
    selected.push({ id, pile: item.pile })
  }
  return selected
}
