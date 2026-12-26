import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"

type CreditSource = { sourceRef: string; playerId: PlayerId; credits: Credits }

export type ChangeCreditsEffect = {
  type: typeof EffectType.CHANGE_CREDITS
  sourceRef: string
  playerId: PlayerId
  amount: CreditsDelta
}
export const ChangeCreditsEffect = {
  grant: ({ credits, ...source }: CreditSource): ChangeCreditsEffect => ({
    type: EffectType.CHANGE_CREDITS,
    ...source,
    amount: CreditsDelta.create(credits),
  }),
  spend: ({ credits, ...source }: CreditSource): ChangeCreditsEffect => ({
    type: EffectType.CHANGE_CREDITS,
    ...source,
    amount: CreditsDelta.create(0 - credits),
  }),
}
