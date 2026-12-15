import type { OmitOverUnion } from "@guillaume-docquier/tools-ts"
import type { Order } from "#shared/domain/orders/Order.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"

export type DraftOrder = OmitOverUnion<Order, "id" | "cost">
export type DraftOrderOfType<T extends OrderType> = Extract<DraftOrder, { type: T }>
