import type { ConstructBuildingEffect } from "#shared/game-rules/effects/variants/ConstructBuildingEffect.ts"
import type { GrantCreditsEffect } from "#shared/game-rules/effects/variants/GrantCreditsEffect.ts"
import type { SpendCreditsEffect } from "#shared/game-rules/effects/variants/SpendCreditsEffect.ts"

export type Effect = GrantCreditsEffect | SpendCreditsEffect | ConstructBuildingEffect
