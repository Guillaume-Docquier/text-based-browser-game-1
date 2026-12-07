import type { AcceptedOrder } from "#shared/domain/orders/Order.ts"
import type { OrderFacts } from "#shared/domain/orders/orderRules.ts"
import type { PlayerId } from "#shared/domain/players/PlayerId.ts"
import type { BuildingId } from "#shared/domain/world/buildings/Building.ts"
import type { Planet } from "#shared/domain/world/planets/Planet.ts"
import type { OutputOwnership } from "#shared/domain/world/warehouse.ts"

export type TurnState = Pick<OrderFacts, "gameId" | "turn" | "buildings" | "ships" | "items" | "bodies"> & {
  readonly players: ReadonlyArray<{ id: PlayerId; balance: string }>
  readonly planets: ReadonlyArray<Pick<Planet, "id" | "area" | "ownerPlayerId" | "x" | "y" | "metalProduction" | "remainingMetalDeposit">>
  readonly orders: readonly AcceptedOrder[]
  readonly settings: { readonly mineOutputs: ReadonlyArray<{ mineId: BuildingId; output: OutputOwnership }> }
  readonly swarmTarget: number
}
