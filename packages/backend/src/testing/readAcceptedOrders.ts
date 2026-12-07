import type { AcceptedOrder, Order, SubmitOrder } from "shared/domain/orders/Order.ts"
import type { AuthenticatedApiClient } from "./ApiClient.ts"
import { readPrivatePlanningState } from "./readPrivatePlanningState.ts"

export async function readAcceptedOrders<T extends Order["type"]>(
  client: AuthenticatedApiClient["client"],
  scope: Pick<SubmitOrder, "gameId" | "turn">,
  type: T,
): Promise<Array<AcceptedOrder & { payload: Extract<Order, { type: T }> }>> {
  const { orders } = await readPrivatePlanningState(client, scope)
  return orders.filter((order): order is AcceptedOrder & { payload: Extract<Order, { type: T }> } => order.payload.type === type)
}
