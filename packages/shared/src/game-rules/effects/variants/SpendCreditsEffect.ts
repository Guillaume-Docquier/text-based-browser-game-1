import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { EffectType } from "#shared/game-rules/effects/EffectType.ts"

export type SpendCreditsEffect = { type: typeof EffectType.SPEND_CREDITS; playerId: PlayerId; credits: Credits }
