import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipId } from "#shared/domain/world/ships/ShipId.ts"
import type { EntityDelta } from "./EntityDelta.ts"

export type ShipDelta = EntityDelta<Ship, "x" | "y" | "navigation">

export const ShipDelta = {
  create: (id: ShipId): ShipDelta => ({ id }),
}
