import { z } from "zod"
import type { PlayerId } from "../../players/PlayerId.ts"
import { ItemIdSchema, PileSchema, type Item } from "../Item.ts"
import { PlanetIdSchema } from "../planets/PlanetId.ts"
import { ALLOY_RECIPE } from "../refiningRecipe.ts"
import { canReleaseItems, type DropOffInventory, type ReleaseItem } from "../ReleaseOrder.ts"
import { BuildingIdSchema, type Building } from "./Building.ts"
import { grantsAction } from "./buildingDefinitions.ts"
export const RefineOrderSchema = z.object({
  id: z.uuid(),
  refineryId: BuildingIdSchema,
  planetId: PlanetIdSchema,
  itemIds: z.array(ItemIdSchema).length(ALLOY_RECIPE.inputCount),
  pile: PileSchema,
})
export type RefineOrder = z.infer<typeof RefineOrderSchema>
export type Refinement = Omit<RefineOrder, "id"> & { playerId: PlayerId }
export type RefiningItem = ReleaseItem & Pick<Item, "type">
export function canRefine(order: Refinement, refinery: Building | undefined, inventory: DropOffInventory<RefiningItem>): boolean {
  return (
    refinery !== undefined &&
    grantsAction(refinery, "refining") &&
    refinery.id === order.refineryId &&
    refinery.planetId === order.planetId &&
    order.itemIds.length === ALLOY_RECIPE.inputCount &&
    canReleaseItems(order, inventory) &&
    order.itemIds.every((id) => inventory.items.get(id)?.type === ALLOY_RECIPE.input)
  )
}
