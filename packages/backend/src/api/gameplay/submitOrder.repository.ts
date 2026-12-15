import { type Branded, Assert, branded, Result } from "@guillaume-docquier/tools-ts"
import { and, desc, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import type { DraftOrderOfType } from "shared/domain/orders/DraftOrder.ts"
import { type Order, OrderSchema } from "shared/domain/orders/Order.ts"
import type { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import type { BuildStructureOrderFinalizationContext } from "shared/game-rules/orders/finalizers/finalizeBuildStructureOrder.ts"
import type { Clock } from "#lib/Clock.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { ordersTable, planetsTable, playersTable, turnsTable } from "#lib/db/schema.ts"
import { getGameBuildings } from "#lib/db/world/buildings/getGameBuildings.ts"
import { SubmitOrderError, SubmitOrderRollbackError } from "./submitOrder.error.ts"

export type OrdersForUpdate = Branded<
  "OrdersForUpdate",
  Readonly<{
    gameId: GameId
    turn: TurnNumber
    playerId: PlayerId
  }>
>

export class SubmitOrderRepository {
  private readonly clock: Clock

  public constructor({ clock }: { clock: Clock }) {
    this.clock = clock
  }

  public async getOrdersForUpdate(
    { gameId, turn, playerId }: { gameId: GameId; turn: TurnNumber; playerId: PlayerId },
    tx: Transaction,
  ): Promise<Result<OrdersForUpdate, "TURN_NOT_OPEN" | "PLAYER_READY">> {
    const [latestTurn] = await tx
      .select({ gameId: turnsTable.gameId, turn: turnsTable.turn, status: turnsTable.status, endsAt: turnsTable.endsAt })
      .from(turnsTable)
      .where(eq(turnsTable.gameId, gameId))
      .orderBy(desc(turnsTable.turn))
      .limit(1)
      .for("no key update")
    if (latestTurn?.turn !== turn || latestTurn.status !== TurnStatus.COLLECTING_ACTIONS || latestTurn.endsAt <= this.clock.now()) {
      return Result.Failure("TURN_NOT_OPEN")
    }

    const [player] = await tx
      .select({ isReady: playersTable.isReady })
      .from(playersTable)
      .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, playerId)))
    Assert.isDefined(player)
    if (player.isReady) {
      return Result.Failure("PLAYER_READY")
    }

    return Result.Success(branded({ gameId: latestTurn.gameId, turn: latestTurn.turn, playerId }))
  }

  public async insertOrder({ gameId, turn, playerId, id, type, cost, ...details }: Order, tx: Transaction): Promise<void> {
    await tx.insert(ordersTable).values({ gameId, turn, playerId, id, type, cost, details })
  }

  public async getBuildStructureOrderFinalizationContext(
    { gameId, turn, playerId, planetId }: DraftOrderOfType<typeof OrderType.BUILD_STRUCTURE>,
    tx: Transaction,
  ): Promise<BuildStructureOrderFinalizationContext> {
    const [target] = await tx
      .select({ planet: planetsTable, credits: playersTable.credits })
      .from(planetsTable)
      .innerJoin(playersTable, and(eq(playersTable.gameId, planetsTable.gameId), eq(playersTable.playerId, playerId)))
      .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, planetId)))
    if (target === undefined) {
      throw new SubmitOrderRollbackError(SubmitOrderError.PLANET_DOES_NOT_EXIST)
    }
    Assert.isDefined(target.credits)

    const planetBuildings = await getGameBuildings(gameId, tx, planetId)
    const orderRows = await tx
      .select()
      .from(ordersTable)
      .where(and(eq(ordersTable.gameId, gameId), eq(ordersTable.turn, turn), eq(ordersTable.playerId, playerId)))

    return {
      player: { id: playerId, credits: target.credits },
      planet: target.planet,
      planetBuildings,
      committedOrders: orderRows.map(({ details, ...columns }) => OrderSchema.parse({ ...details, ...columns })),
    }
  }
}
