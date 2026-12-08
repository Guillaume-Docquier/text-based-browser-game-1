import { z } from "zod"
import { GameIdSchema } from "#shared/domain/games/GameId.ts"
import { TurnNumberSchema } from "#shared/domain/games/TurnNumber.ts"
import { OrderIdSchema } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import { PlayerIdSchema } from "#shared/domain/players/PlayerId.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- This is template zod schema, the return type would not be legible
export function makeOrder<TOrderType extends OrderType, TPayload extends z.ZodObject>({
  type,
  payload,
}: {
  type: TOrderType
  payload: TPayload
}) {
  return z.object({
    gameId: GameIdSchema,
    id: OrderIdSchema,
    turn: TurnNumberSchema,
    playerId: PlayerIdSchema,
    type: z.literal(type),
    payload,
  })
}
