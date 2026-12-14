import type { Branded } from "@guillaume-docquier/tools-ts"
import type { Order } from "#shared/domain/orders/Order.ts"

export type ValidOrder = Branded<"ValidOrder", Order>
