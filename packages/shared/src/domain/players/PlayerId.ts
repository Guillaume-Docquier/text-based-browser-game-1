import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { z } from "zod"

export type PlayerId = Branded<"PlayerId", string>
export const PlayerIdSchema = z.uuid().transform(branded<PlayerId>)
export const PlayerId = {
  create: (id = v4()): PlayerId => typedParse(PlayerIdSchema, id),
}
