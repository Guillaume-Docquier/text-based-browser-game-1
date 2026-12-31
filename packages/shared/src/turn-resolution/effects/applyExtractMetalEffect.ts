import { Assert } from "@guillaume-docquier/tools-ts"
import { NonNegativeInteger } from "#shared/domain/NonNegativeInteger.ts"
import { InventoryRef } from "#shared/domain/world/InventoryRef.ts"
import type { Resource } from "#shared/domain/world/resources/Resource.ts"
import { ResourceId } from "#shared/domain/world/resources/ResourceId.ts"
import { ResourceType } from "#shared/domain/world/resources/ResourceType.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { PlanetDelta } from "#shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import { makeDeterministicId } from "#shared/turn-resolution/ids/makeDeterministicId.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/WorkingGameState.ts"
import type { ExtractMetalEffect } from "./variants/ExtractMetalEffect.ts"

export function applyExtractMetalEffect(state: WorkingGameState, delta: GameStateDelta, effect: ExtractMetalEffect): void {
  const planet = state.planets.get(effect.planetId)
  Assert.isDefined(planet)
  const amount = Math.min(effect.amount, planet.metalDeposit)
  if (amount === 0) {
    return
  }

  planet.metalDeposit = NonNegativeInteger.create(planet.metalDeposit - amount)
  delta.planets.getOrInsertComputed(planet.id, PlanetDelta.create).metalDeposit = planet.metalDeposit

  for (let index = 0; index < amount; index++) {
    const resource: Resource = {
      id: ResourceId.create(makeDeterministicId(`resource-${effect.sourceRef}-${state.turn}-${index}`)),
      location: InventoryRef.planet({ planetId: planet.id }),
      type: ResourceType.METAL,
    }
    state.inventory.set(resource.id, resource)
    delta.newResources.push(resource)
  }
}
