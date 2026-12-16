import type { Credits } from "#shared/domain/players/Credits.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import type { ShipType } from "#shared/domain/world/ships/ShipType.ts"
import { CreditRules } from "#shared/game-rules/credits/CreditRules.ts"
import { ShipTraits } from "./ShipTraits.ts"

export type Position = Readonly<{ x: number; y: number }>

export function distanceInLy(from: Position, to: Position): number {
  return Math.hypot(to.x - from.x, to.y - from.y)
}

export function departureSpeed(type: ShipType): number {
  const { thrust, emptyMass } = ShipTraits[type]
  return 0.5 * Math.sqrt(thrust / emptyMass)
}

export type TripEstimate = { distance: number; turns: number; cost: Credits }

export function estimateTrip(ship: Ship, destination: Position): TripEstimate {
  const distance = distanceInLy(ship, destination)
  return { distance, turns: Math.ceil(distance / departureSpeed(ship.type)), cost: CreditRules.cost(5 * distance) }
}
