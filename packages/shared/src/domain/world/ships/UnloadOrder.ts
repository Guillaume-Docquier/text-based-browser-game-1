import { z } from "zod"
import type { PlayerId } from "../../players/PlayerId.ts"
import { ItemIdSchema, Pile, PileSchema, type ItemId } from "../Item.ts"
import { SUN_ID } from "../Sol.ts"
import { ShipIdSchema, type Ship } from "./Ship.ts"
import { BodyRefSchema, type BodyRef } from "./travel.ts"
export const UnloadOrderSchema = z.object({
  id: z.uuid(),
  shipId: ShipIdSchema,
  destination: BodyRefSchema,
  pile: PileSchema,
  itemIds: z.array(ItemIdSchema).min(1),
})
export type UnloadOrder = z.infer<typeof UnloadOrderSchema>
export type UnloadShip = Pick<Ship, "id" | "ownerPlayerId" | "planetId" | "starId"> & { itemIds: readonly ItemId[] }
export function unloadPiles(ship: UnloadShip, playerId: PlayerId, destination: BodyRef, colonyOwner: PlayerId | null | undefined): Pile[] {
  if (ship.ownerPlayerId !== playerId) {
    return []
  }
  if (destination.kind === "star") {
    return destination.id === SUN_ID && ship.starId === SUN_ID ? [Pile.DROP_OFF] : []
  }
  if (ship.planetId !== destination.id || colonyOwner === null || colonyOwner === undefined) {
    return []
  }
  return colonyOwner === playerId ? [Pile.DROP_OFF, Pile.PICKUP] : [Pile.DROP_OFF]
}
export function canUnload(
  order: Pick<UnloadOrder, "itemIds" | "shipId" | "destination" | "pile">,
  playerId: PlayerId,
  ship: UnloadShip | undefined,
  colonyOwner: PlayerId | null | undefined,
): boolean {
  return (
    ship !== undefined &&
    ship.id === order.shipId &&
    unloadPiles(ship, playerId, order.destination, colonyOwner).includes(order.pile) &&
    order.itemIds.length > 0 &&
    new Set(order.itemIds).size === order.itemIds.length &&
    order.itemIds.every((id) => ship.itemIds.includes(id))
  )
}
