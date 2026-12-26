import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { z } from "zod"

export const TurnNumberSchema = z
  .int()
  .positive()
  .transform(branded<TurnNumber>)
export type TurnNumber = Branded<"Turn", number>
export const TurnNumber = {
  create: (turnNumber: number): TurnNumber => typedParse(TurnNumberSchema, turnNumber),
  next: (turn: TurnNumber): TurnNumber => TurnNumber.create(turn + 1),
}
