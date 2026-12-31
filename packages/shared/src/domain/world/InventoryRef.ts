import { z } from "zod"
import { InventoryRefType } from "#shared/domain/world/InventoryRefType.ts"
import { PlanetIdSchema } from "#shared/domain/world/planets/PlanetId.ts"
import { ShipIdSchema } from "#shared/domain/world/ships/ShipId.ts"

type PlanetInventoryRef = z.infer<typeof PlanetInventoryRefSchema>
const PlanetInventoryRefSchema = z.strictObject({ type: z.literal(InventoryRefType.PLANET), planetId: PlanetIdSchema })

type ShipInventoryRef = z.infer<typeof ShipInventoryRefSchema>
const ShipInventoryRefSchema = z.strictObject({ type: z.literal(InventoryRefType.SHIP), shipId: ShipIdSchema })

export type InventoryRef = z.infer<typeof InventoryRefSchema>
export const InventoryRefSchema = z.discriminatedUnion("type", [PlanetInventoryRefSchema, ShipInventoryRefSchema])
export const InventoryRef = {
  id: (ref: InventoryRef): PlanetInventoryRef["planetId"] | ShipInventoryRef["shipId"] =>
    ref.type === InventoryRefType.PLANET ? ref.planetId : ref.shipId,
  planet: ({ planetId }: Omit<PlanetInventoryRef, "type">): PlanetInventoryRef => ({ type: InventoryRefType.PLANET, planetId }),
  ship: ({ shipId }: Omit<ShipInventoryRef, "type">): ShipInventoryRef => ({ type: InventoryRefType.SHIP, shipId }),
  equals: (left: InventoryRef, right: InventoryRef): boolean =>
    left.type === right.type && InventoryRef.id(left) === InventoryRef.id(right),
}
