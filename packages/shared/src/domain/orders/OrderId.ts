import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { typedParse } from "@guillaume-docquier/tools-ts/schemas"
import { v4 } from "uuid"
import { z } from "zod"

export const OrderIdSchema = z.uuid().transform(branded<OrderId>)
export type OrderId = Branded<"OrderId", string>
export const OrderId = {
  create: (id = v4()): OrderId => typedParse(OrderIdSchema, id),
}
