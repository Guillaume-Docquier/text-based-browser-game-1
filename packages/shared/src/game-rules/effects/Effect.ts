import type { GrantCreditsEffect } from "#shared/game-rules/effects/variants/GrantCreditsEffect.ts"
import type { ConstructBuildingEffect } from "./variants/ConstructBuildingEffect.ts"
import type { SpendCreditsEffect } from "./variants/SpendCreditsEffect.ts"

export type Effect = GrantCreditsEffect | ConstructBuildingEffect | SpendCreditsEffect
