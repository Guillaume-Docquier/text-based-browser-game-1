import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"

export type GrantCreditsEffect = {
  type: typeof EffectType.GRANT_CREDITS
  sourceRef: string
  playerId: PlayerId
  credits: Credits
}
export const GrantCreditsEffect = {
  create: ({ sourceRef, playerId, credits }: Omit<GrantCreditsEffect, "type">): GrantCreditsEffect => ({
    type: EffectType.GRANT_CREDITS,
    sourceRef,
    playerId,
    credits,
  }),
}
