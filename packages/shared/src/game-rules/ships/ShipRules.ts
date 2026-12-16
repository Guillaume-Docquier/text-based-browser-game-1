import { Credits } from "#shared/domain/players/Credits.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"

export const ShipRules = {
  COST_PER_DISTANCE: Credits.create(5),
  shipSpeed: (ship: Ship): number => {
    const shipTraits = ShipTraits[ship.type]
    return 0.5 * Math.sqrt(shipTraits.thrust / shipTraits.mass)
  },
  tripTurns: ({ distance, speed }: { distance: number; speed: number }): number => {
    return Math.ceil(distance / speed)
  },
}
