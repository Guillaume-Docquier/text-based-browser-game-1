import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { EffectType } from "#shared/game-rules/effects/EffectType.ts"

export type GrantCreditsEffect = {
  type: typeof EffectType.GRANT_CREDITS
  playerId: PlayerId
  credits: Credits
}
export const GrantCreditsEffect = {
  create: ({ playerId, credits }: { playerId: PlayerId; credits: Credits }): GrantCreditsEffect => ({
    type: EffectType.GRANT_CREDITS,
    playerId,
    credits,
  }),
}
