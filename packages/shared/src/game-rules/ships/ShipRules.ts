import { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import type { AbilityType } from "#shared/domain/world/ships/abilities/AbilityType.ts"
import type { Ship } from "#shared/domain/world/ships/Ship.ts"
import { ShipTraits } from "#shared/game-rules/ships/ShipTraits.ts"
import { ResourceTraits } from "../resources/ResourceTraits.ts"

export const ShipRules = {
  COST_PER_DISTANCE: Credits.create(5),
  hasAbility: (ship: Ship, abilityType: AbilityType): boolean =>
    ShipTraits[ship.type].abilities.some((ability) => ability.type === abilityType),
  scanRange: (viewerId: PlayerId, ship: Pick<Ship, "ownerPlayerId" | "type">): number =>
    viewerId === ship.ownerPlayerId ? ShipTraits[ship.type].scanRange : 0,
  totalMass: (ship: Pick<Ship, "type">, cargo: readonly Resource[]): number =>
    cargo.reduce((mass, item) => mass + ResourceTraits[item.type].mass, ShipTraits[ship.type].dryMass),
  shipSpeed: (ship: Pick<Ship, "type">, cargo: readonly Resource[]): number =>
    0.5 * Math.sqrt(ShipTraits[ship.type].thrust / ShipRules.totalMass(ship, cargo)),
  tripTurns: ({ distance, speed }: { distance: number; speed: number }): number => Math.ceil(distance / speed),
}
