import { z } from "zod"
import type { PlayerId } from "../../players/PlayerId.ts"
import { ItemIdSchema, PileSchema, type Item } from "../Item.ts"
import { PlanetIdSchema } from "../planets/PlanetId.ts"
import { canReleaseItems, type DropOffInventory, type ReleaseItem } from "../ReleaseOrder.ts"
import { BuildingIdSchema, type Building } from "./Building.ts"
export const RefineOrderSchema = z.object({
  id: z.uuid(),
  refineryId: BuildingIdSchema,
  planetId: PlanetIdSchema,
  itemIds: z.array(ItemIdSchema).length(4),
  pile: PileSchema,
})
export type RefineOrder = z.infer<typeof RefineOrderSchema>
export type Refinement = Omit<RefineOrder, "id"> & { playerId: PlayerId }
export type RefiningItem = ReleaseItem & Pick<Item, "type">
export function canRefine(order: Refinement, refinery: Building | undefined, inventory: DropOffInventory<RefiningItem>): boolean {
  return (
    refinery?.type === "REFINERY" &&
    refinery.id === order.refineryId &&
    refinery.planetId === order.planetId &&
    order.itemIds.length === 4 &&
    canReleaseItems(order, inventory) &&
    order.itemIds.every((id) => inventory.items.get(id)?.type === "METAL")
  )
}
