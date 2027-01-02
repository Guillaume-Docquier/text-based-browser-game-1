import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import {
  createTransferCargoDraftOrderStub,
  createBuildShipDraftOrderStub,
  createMoveShipDraftOrderStub,
  createBuildStructureDraftOrderStub,
  createClaimPlanetDraftOrderStub,
} from "#shared/domain/orders/DraftOrder.stub.ts"
import type { OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import type { OrderType } from "#shared/domain/orders/OrderType.ts"
import { Credits } from "#shared/domain/players/Credits.ts"

type OrderStubOfType<T extends OrderType> = Partial<UnbrandedProperties<OrderOfType<T>>>

export function createBuildShipOrderStub(order?: OrderStubOfType<typeof OrderType.BUILD_SHIP>): OrderOfType<typeof OrderType.BUILD_SHIP> {
  return { ...createBuildShipDraftOrderStub(order), id: OrderId.create(order?.id), cost: Credits.create(order?.cost ?? 0) }
}

export function createBuildStructureOrderStub(
  order?: OrderStubOfType<typeof OrderType.BUILD_STRUCTURE>,
): OrderOfType<typeof OrderType.BUILD_STRUCTURE> {
  return {
    ...createBuildStructureDraftOrderStub(order),
    id: OrderId.create(order?.id),
    cost: Credits.create(order?.cost ?? 0),
  }
}

export function createClaimPlanetOrderStub(
  order?: OrderStubOfType<typeof OrderType.CLAIM_PLANET>,
): OrderOfType<typeof OrderType.CLAIM_PLANET> {
  return {
    ...createClaimPlanetDraftOrderStub(order),
    id: OrderId.create(order?.id),
    cost: Credits.create(order?.cost ?? 0),
  }
}

export function createMoveShipOrderStub(order?: OrderStubOfType<typeof OrderType.MOVE_SHIP>): OrderOfType<typeof OrderType.MOVE_SHIP> {
  return { ...createMoveShipDraftOrderStub(order), id: OrderId.create(order?.id), cost: Credits.create(order?.cost ?? 0) }
}

export function createTransferCargoOrderStub(
  order?: OrderStubOfType<typeof OrderType.TRANSFER_CARGO>,
): OrderOfType<typeof OrderType.TRANSFER_CARGO> {
  return { ...createTransferCargoDraftOrderStub(order), id: OrderId.create(order?.id), cost: Credits.create(order?.cost ?? 0) }
}
