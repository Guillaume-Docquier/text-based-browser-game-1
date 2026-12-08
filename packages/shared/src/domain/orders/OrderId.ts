import { branded, type Branded } from "@guillaume-docquier/tools-ts"
import { z } from "zod"

export type OrderId = Branded<"OrderId", string>
export const OrderIdSchema = z.uuid().transform(branded<OrderId>)
