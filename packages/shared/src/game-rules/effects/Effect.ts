import type { BuildStructureEffect } from "#shared/game-rules/effects/variants/BuildStructureEffect.ts"
import type { GrantCreditsEffect } from "#shared/game-rules/effects/variants/GrantCreditsEffect.ts"
import type { SpendCreditsEffect } from "#shared/game-rules/effects/variants/SpendCreditsEffect.ts"
import type { MoveShipEffect } from "./variants/MoveShipEffect.ts"

export type Effect = SpendCreditsEffect | GrantCreditsEffect | BuildStructureEffect | MoveShipEffect
