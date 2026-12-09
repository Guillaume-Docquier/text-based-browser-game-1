import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { z } from "zod"

export const ShipIdSchema = z.uuid().transform(branded<ShipId>)
export type ShipId = Branded<"ShipId", string>
export const ShipId = {
  create: (): ShipId => typedParse(ShipIdSchema, v4()),
}
