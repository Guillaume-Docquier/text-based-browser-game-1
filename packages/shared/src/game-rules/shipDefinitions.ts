import { ShipType } from "#shared/domain/world/ships/Ship.ts"
import { shipDepartureSpeed } from "./travel.ts"

export const SHIP_TEMPLATES = {
  [ShipType.TRANSPORT]: { type: ShipType.TRANSPORT, thrust: 64, emptyMass: 4, cargoSize: 4 },
  [ShipType.SCOUT]: { type: ShipType.SCOUT, thrust: 16, emptyMass: 0.25, cargoSize: 1 },
  [ShipType.COLONY_SHIP]: { type: ShipType.COLONY_SHIP, thrust: 64, emptyMass: 4, cargoSize: 0 },
} as const
export type ShipProfile = (typeof SHIP_TEMPLATES)[ShipType] & { currentSpeed: number; occupiedSlots: number }
export function inspectShip(type: ShipType, cargoMasses: readonly number[]): ShipProfile {
  const template = SHIP_TEMPLATES[type]
  return { ...template, currentSpeed: shipDepartureSpeed(template, cargoMasses), occupiedSlots: cargoMasses.length }
}
