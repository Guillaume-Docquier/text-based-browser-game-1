import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"

export type SpendCreditsEffect = {
  type: typeof EffectType.SPEND_CREDITS
  sourceRef: string
  playerId: PlayerId
  credits: Credits
}
export const SpendCreditsEffect = {
  create: ({ sourceRef, playerId, credits }: Omit<SpendCreditsEffect, "type">): SpendCreditsEffect => ({
    type: EffectType.SPEND_CREDITS,
    sourceRef,
    playerId,
    credits,
  }),
}
