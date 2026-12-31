import type { Enumify } from "@guillaume-docquier/tools-ts"
import { z } from "zod"
import { PlanetIdSchema } from "./planets/PlanetId.ts"
import { ShipIdSchema } from "./ships/ShipId.ts"

export type InventoryRefType = Enumify<typeof InventoryRefType>
export const InventoryRefType = { PLANET: "PLANET", SHIP: "SHIP" } as const

const PlanetInventorySchema = z.strictObject({ type: z.literal(InventoryRefType.PLANET), planetId: PlanetIdSchema })
const ShipInventorySchema = z.strictObject({ type: z.literal(InventoryRefType.SHIP), shipId: ShipIdSchema })
type PlanetInventory = z.infer<typeof PlanetInventorySchema>
type ShipInventory = z.infer<typeof ShipInventorySchema>
export const InventoryRefSchema = z.discriminatedUnion("type", [PlanetInventorySchema, ShipInventorySchema])
export type InventoryRef = z.infer<typeof InventoryRefSchema>
export const InventoryRef = {
  planet: ({ planetId }: Omit<PlanetInventory, "type">): PlanetInventory => ({ type: InventoryRefType.PLANET, planetId }),
  ship: ({ shipId }: Omit<ShipInventory, "type">): ShipInventory => ({ type: InventoryRefType.SHIP, shipId }),
  equals: (left: InventoryRef, right: InventoryRef): boolean =>
    left.type === InventoryRefType.PLANET
      ? right.type === InventoryRefType.PLANET && left.planetId === right.planetId
      : right.type === InventoryRefType.SHIP && left.shipId === right.shipId,
}
