import { PlayerIdSchema } from "shared/domain/players/PlayerId.ts"
import { TurnStatusSchema } from "shared/domain/turns/TurnStatus.ts"
import { z } from "zod"
import { snapshotStream } from "./snapshotStream.ts"

export type TurnState = z.infer<typeof TurnStateSchema>
export const TurnStateSchema = z.object({
  turn: z.number().nullable(),
  turnStatus: TurnStatusSchema,
  turnEndsAt: z.date().nullable(),
  readinessByPlayerId: z.record(PlayerIdSchema, z.boolean()),
})

export const TurnStateStreamSchema = snapshotStream(TurnStateSchema)
