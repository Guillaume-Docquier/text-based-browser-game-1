import type { ClaimPlanetAbility } from "#shared/domain/world/ships/abilities/variants/ClaimPlanetAbility.ts"
import type { MoveAbility } from "#shared/domain/world/ships/abilities/variants/MoveAbility.ts"

export type Ability = MoveAbility | ClaimPlanetAbility
