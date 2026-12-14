import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { GameId } from "#shared/domain/games/GameId.ts"
import { TurnNumber } from "#shared/domain/games/TurnNumber.ts"
import type { OrderOfType } from "#shared/domain/orders/Order.ts"
import { OrderId } from "#shared/domain/orders/OrderId.ts"
import { OrderType } from "#shared/domain/orders/OrderType.ts"
import { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BuildingType } from "#shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "#shared/domain/world/planets/AreaNumber.ts"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"

type OrderStubOfType<T extends OrderType> = Partial<UnbrandedProperties<OrderOfType<T>>>

export function createBuildStructureOrderStub(
  order?: OrderStubOfType<typeof OrderType.BUILD_STRUCTURE>,
): OrderOfType<typeof OrderType.BUILD_STRUCTURE> {
  return {
    type: OrderType.BUILD_STRUCTURE,
    buildingType: BuildingType.COMMAND_CENTER,
    ...order,
    id: OrderId.create(order?.id),
    gameId: GameId.create(order?.gameId ?? 1),
    turn: TurnNumber.create(order?.turn ?? 1),
    playerId: PlayerId.create(order?.playerId),
    planetId: PlanetId.create(order?.planetId),
    area: AreaNumber.create(order?.area ?? 1),
  }
}
