import { AbilityType } from "#shared/domain/world/ships/abilities/AbilityType.ts"

export type ClaimPlanetAbility = {
  type: typeof AbilityType.CLAIM_PLANET
}
export const ClaimPlanetAbility = {
  create: (): ClaimPlanetAbility => ({ type: AbilityType.CLAIM_PLANET }),
}
