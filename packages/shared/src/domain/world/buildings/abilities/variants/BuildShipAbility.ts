import { AbilityType } from "#shared/domain/world/buildings/abilities/AbilityType.ts"

export type BuildShipAbility = {
  type: typeof AbilityType.BUILD_SHIP
}
export const BuildShipAbility = {
  create: (): BuildShipAbility => ({ type: AbilityType.BUILD_SHIP }),
}
