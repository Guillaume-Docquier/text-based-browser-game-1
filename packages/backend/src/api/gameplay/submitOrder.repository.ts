import { type Branded, Assert, branded, Result } from "@guillaume-docquier/tools-ts"
import { and, desc, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import type { DraftOrderOfType } from "shared/domain/orders/DraftOrder.ts"
import type { Order } from "shared/domain/orders/Order.ts"
import type { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { BuildShipOrderFinalizationContext } from "shared/game-rules/orders/finalizers/finalizeBuildShipOrder.ts"
import type { BuildStructureOrderFinalizationContext } from "shared/game-rules/orders/finalizers/finalizeBuildStructureOrder.ts"
import type { ClaimPlanetOrderFinalizationContext } from "shared/game-rules/orders/finalizers/finalizeClaimPlanetOrder.ts"
import type { MoveShipOrderFinalizationContext } from "shared/game-rules/orders/finalizers/finalizeMoveShipOrder.ts"
import type { Clock } from "#lib/Clock.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { getPlayerOrdersForTurn } from "#lib/db/orders/getOrders.ts"
import { buildingsTable, ordersTable, starsTable, planetsTable, playersTable, turnsTable } from "#lib/db/schema.ts"
import { getGameBuildings } from "#lib/db/world/buildings/getGameBuildings.ts"
import { getShipById } from "#lib/db/world/ships/gameShips.ts"
import { SubmitOrderError, SubmitOrderRollbackError } from "./submitOrder/submitOrder.error.ts"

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

  public async getClaimPlanetOrderFinalizationContext(
    { gameId, turn, playerId, shipId }: DraftOrderOfType<typeof OrderType.CLAIM_PLANET>,
    tx: Transaction,
  ): Promise<ClaimPlanetOrderFinalizationContext> {
    const ship = await getShipById(gameId, shipId, tx)
    const station = ship?.navigation.type === NavigationStateType.STATIONED ? ship.navigation.at : undefined
    const [planet] =
      station?.type === BodyRefType.PLANET
        ? await tx
            .select({ id: planetsTable.id, ownerPlayerId: planetsTable.ownerPlayerId })
            .from(planetsTable)
            .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, station.planetId)))
        : []
    return { ship, planet, committedOrders: await getPlayerOrdersForTurn(gameId, turn, playerId, tx) }
  }

  public async getMoveShipOrderFinalizationContext(
    { gameId, turn, playerId, shipId, destination }: DraftOrderOfType<typeof OrderType.MOVE_SHIP>,
    tx: Transaction,
  ): Promise<MoveShipOrderFinalizationContext> {
    const ship = await getShipById(gameId, shipId, tx)
    const [player] = await tx
      .select({ credits: playersTable.credits })
      .from(playersTable)
      .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, playerId)))
    Assert.isDefined(player?.credits)
    const [body] =
      destination.type === BodyRefType.STAR
        ? await tx
            .select()
            .from(starsTable)
            .where(and(eq(starsTable.gameId, gameId), eq(starsTable.id, destination.starId)))
        : await tx
            .select()
            .from(planetsTable)
            .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, destination.planetId)))
    return { ship, destination: body, credits: player.credits, committedOrders: await getPlayerOrdersForTurn(gameId, turn, playerId, tx) }
  }

  public async getBuildShipOrderFinalizationContext(
    { gameId, turn, playerId, shipyardId }: DraftOrderOfType<typeof OrderType.BUILD_SHIP>,
    tx: Transaction,
  ): Promise<BuildShipOrderFinalizationContext> {
    const [target] = await tx
      .select({ buildingType: buildingsTable.type, ownerPlayerId: planetsTable.ownerPlayerId, credits: playersTable.credits })
      .from(buildingsTable)
      .innerJoin(planetsTable, and(eq(planetsTable.gameId, buildingsTable.gameId), eq(planetsTable.id, buildingsTable.planetId)))
      .innerJoin(playersTable, and(eq(playersTable.gameId, buildingsTable.gameId), eq(playersTable.playerId, playerId)))
      .where(and(eq(buildingsTable.gameId, gameId), eq(buildingsTable.id, shipyardId)))
    if (target === undefined) {
      throw new SubmitOrderRollbackError(SubmitOrderError.BUILDING_NOT_FOUND)
    }
    Assert.isDefined(target.credits)

    return { ...target, credits: target.credits, committedOrders: await getPlayerOrdersForTurn(gameId, turn, playerId, tx) }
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
    const committedOrders = await getPlayerOrdersForTurn(gameId, turn, playerId, tx)

    return {
      player: { id: playerId, credits: target.credits },
      planet: target.planet,
      planetBuildings,
      committedOrders,
    }
  }
}
