import { uuid } from "drizzle-orm/pg-core"
import type { OrderId } from "shared/domain/orders/OrderId.ts"

// oxlint-disable-next-line typescript/explicit-function-return-type -- Let drizzle inference do the work
export const orderIdColumn = (name: string) => uuid(name).$type<OrderId>()
