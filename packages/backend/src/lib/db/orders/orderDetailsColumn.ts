import type { OmitOverUnion } from "@guillaume-docquier/tools-ts"
import { jsonb } from "drizzle-orm/pg-core"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let Drizzle infer the column builder type.
export const orderDetailsColumn = (name: string) => jsonb(name).$type<OmitOverUnion<OrderDetails, "type">>()
