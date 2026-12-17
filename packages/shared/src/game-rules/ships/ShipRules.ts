import { Credits } from "#shared/domain/players/Credits.ts"
import { AbilityType } from "#shared/domain/world/ships/abilities/AbilityType.ts"
import type { Stationed } from "#shared/domain/world/ships/NavigationState.ts"
import { NavigationStateType } from "#shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"

export const ShipRules = {
  COST_PER_DISTANCE: Credits.create(5),
  canDepart: (ship: Ship): ship is Ship & { navigation: Stationed } =>
    ship.navigation.type === NavigationStateType.STATIONED &&
    ShipTraits[ship.type].abilities.some((ability) => ability.type === AbilityType.MOVE),
  shipSpeed: (ship: Ship): number => {
    const shipTraits = ShipTraits[ship.type]
    return 0.5 * Math.sqrt(shipTraits.thrust / shipTraits.mass)
  },
  tripTurns: ({ distance, speed }: { distance: number; speed: number }): number => {
    return Math.ceil(distance / speed)
  },
}
