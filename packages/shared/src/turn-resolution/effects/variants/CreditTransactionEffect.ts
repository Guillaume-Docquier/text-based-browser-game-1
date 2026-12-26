import type { Credits } from "#shared/domain/players/Credits.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { EffectType } from "#shared/turn-resolution/effects/EffectType.ts"
import { CreditsDelta } from "#shared/turn-resolution/game-state-deltas/CreditsDelta.ts"

type CreditTransactionEffectInput = { sourceRef: string; playerId: PlayerId; credits: Credits }

export type CreditTransactionEffect = {
  type: typeof EffectType.CREDIT_TRANSACTION
  sourceRef: string
  playerId: PlayerId
  amount: CreditsDelta
}
export const CreditTransactionEffect = {
  credit: ({ credits, ...source }: CreditTransactionEffectInput): CreditTransactionEffect => ({
    type: EffectType.CREDIT_TRANSACTION,
    ...source,
    amount: CreditsDelta.create(credits),
  }),
  debit: ({ credits, ...source }: CreditTransactionEffectInput): CreditTransactionEffect => ({
    type: EffectType.CREDIT_TRANSACTION,
    ...source,
    amount: CreditsDelta.create(0 - credits),
  }),
}
