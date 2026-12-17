import { AbilityType } from "#shared/domain/world/ships/abilities/AbilityType.ts"

export type MoveAbility = {
  type: typeof AbilityType.MOVE
}
export const MoveAbility = {
  create: (): MoveAbility => ({ type: AbilityType.MOVE }),
}
