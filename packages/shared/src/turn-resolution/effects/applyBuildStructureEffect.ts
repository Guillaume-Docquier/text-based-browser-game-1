import { BuildingId } from "#shared/domain/world/buildings/BuildingId.ts"
import type { BuildStructureEffect } from "#shared/turn-resolution/effects/variants/BuildStructureEffect.ts"
import type { GameStateDelta } from "#shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import { makeDeterministicId } from "#shared/turn-resolution/ids/makeDeterministicId.ts"
import type { WorkingGameState } from "#shared/turn-resolution/models/IndexedGameState.ts"

export function applyBuildStructureEffect(state: WorkingGameState, delta: GameStateDelta, effect: BuildStructureEffect): void {
  const ref = `building-${effect.planetId}-${effect.area}-${effect.sourceRef}`
  const building = {
    id: BuildingId.create(makeDeterministicId(ref)),
    planetId: effect.planetId,
    area: effect.area,
    type: effect.buildingType,
  }
  state.buildings.set(building.id, building)
  delta.newBuildings.push(building)
}
