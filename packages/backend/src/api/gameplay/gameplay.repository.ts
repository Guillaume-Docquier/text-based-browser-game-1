import { type Branded, Assert, branded, type Logger, Result } from "@guillaume-docquier/tools-ts"
import { and, desc, eq, gt } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import type { OrderDetails } from "shared/domain/orders/OrderDetails.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { Star } from "shared/domain/world/stars/Star.ts"
import type { BuildOrderContext } from "shared/game-rules/buildings/buildOrderRules.ts"
import { GetPlayerViewError, GetPlayerViewRollbackError } from "#api/gameplay/getPlayerView.error.ts"
import type { PlayerView } from "#api/gameplay/PlayerView.ts"
import { UpdateReadinessError, UpdateReadinessRollbackError } from "#api/gameplay/updateReadiness.error.ts"
import type { Clock } from "#lib/Clock.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { getConstructionOrders, isCommittedOrder } from "#lib/db/orders/getConstructionOrders.ts"
import { PostgresRepository } from "#lib/db/PostgresRepository.ts"
import { ordersTable, planetsTable, playersTable, starsTable, turnsTable, turnsProcessingTable } from "#lib/db/schema.ts"
import { getGameBuildings } from "#lib/db/world/buildings/getGameBuildings.ts"
import { GetOrdersError } from "./getOrders.error.ts"
import { GetTurnStateError } from "./getTurnState.error.ts"
import { OrdersForTurnSchema, type OrdersForTurn } from "./OrdersForTurn.ts"
import type { TurnState } from "./TurnState.ts"

export type ReadinessForUpdate = Branded<
  "ReadinessForUpdate",
  Readonly<{
    gameId: GameId
    playerId: PlayerId
    turn: TurnNumber
    players: ReadonlyArray<{ id: PlayerId; isReady: boolean }>
  }>
>

export type OrdersForUpdate = Branded<
  "OrdersForUpdate",
  Readonly<{
    gameId: GameId
    turn: TurnNumber
    playerId: PlayerId
  }>
>

export class GameplayRepository extends PostgresRepository {
  private readonly logger: Logger
  private readonly clock: Clock

  public constructor({ logger, db, clock }: { logger: Logger; db: PostgresRepository["db"]; clock: Clock }) {
    super({ db })
    this.logger = logger.child({ scope: "gameplay-repository" })
    this.clock = clock
  }

  public async getPlayerView(
    { gameId, playerId }: { gameId: GameId; playerId: PlayerId },
    db: PostgresRepository["db"] = this.db,
  ): Promise<Result<PlayerView, GetPlayerViewError>> {
    const playerViewResult = await Result.tryCatch(
      db.transaction(
        async (tx) => {
          const turns = await tx
            .select({
              turn: turnsTable.turn,
            })
            .from(turnsTable)
            .where(eq(turnsTable.gameId, gameId))
            .orderBy(desc(turnsTable.turn))
            .limit(1)
          Assert.isTrue(turns.length <= 1)

          const turn = turns[0]
          if (turn === undefined) {
            throw new GetPlayerViewRollbackError(GetPlayerViewError.TURN_NOT_FOUND)
          }

          const players = await tx
            .select({
              id: playersTable.playerId,
              color: playersTable.color,
              credits: playersTable.credits,
            })
            .from(playersTable)
            .where(eq(playersTable.gameId, gameId))
          const player = players.find(({ id }) => id === playerId)
          Assert.isDefined(player)
          Assert.isDefined(player.credits)
          const opponents = Object.fromEntries(players.filter(({ id }) => id !== playerId).map(({ id, color }) => [id, { id, color }]))

          const stars = await tx.select().from(starsTable).where(eq(starsTable.gameId, gameId)).orderBy(starsTable.id)
          const planets = await tx.select().from(planetsTable).where(eq(planetsTable.gameId, gameId)).orderBy(planetsTable.id)

          const buildings = await getGameBuildings(gameId, tx)

          return {
            buildings,
            player: { id: player.id, color: player.color, credits: player.credits },
            opponents,
            galaxy: toGalaxyModel({ stars, planets }),
            gameId,
            turn: turn.turn,
          }
        },
        { isolationLevel: "repeatable read" },
      ),
    )

    if (Result.isFailure(playerViewResult)) {
      this.logger.error("Could not get player game state by ids", { gameId, playerId, error: playerViewResult.error })
      if (playerViewResult.error instanceof GetPlayerViewRollbackError) {
        return Result.Failure(playerViewResult.error.code)
      }

      return Result.Failure(GetPlayerViewError.UNKNOWN)
    }

    return playerViewResult
  }

  public async getTurnState({ gameId }: { gameId: GameId }): Promise<Result<TurnState, GetTurnStateError>> {
    const latestTurn = this.db
      .select({ gameId: turnsTable.gameId, turn: turnsTable.turn, turnStatus: turnsTable.status, turnEndsAt: turnsTable.endsAt })
      .from(turnsTable)
      .where(eq(turnsTable.gameId, gameId))
      .orderBy(desc(turnsTable.turn))
      .limit(1)
      .as("latest_turn")
    const rows = await Result.tryCatch(
      this.db
        .select({
          turn: latestTurn.turn,
          turnStatus: latestTurn.turnStatus,
          turnEndsAt: latestTurn.turnEndsAt,
          playerId: playersTable.playerId,
          isReady: playersTable.isReady,
        })
        .from(latestTurn)
        .innerJoin(playersTable, eq(playersTable.gameId, latestTurn.gameId)),
    )
    if (Result.isFailure(rows)) {
      this.logger.error("Could not get turn state", { gameId, error: rows.error })
      return Result.Failure(GetTurnStateError.UNKNOWN)
    }

    const current = rows.value[0]
    if (current === undefined) {
      return Result.Failure(GetTurnStateError.TURN_NOT_FOUND)
    }

    return Result.Success({
      turn: current.turn,
      turnStatus: current.turnStatus,
      turnEndsAt: current.turnEndsAt,
      readinessByPlayerId: Object.fromEntries(rows.value.map(({ playerId, isReady }) => [playerId, isReady])),
    })
  }

  public async getOrders({ gameId, playerId }: { gameId: GameId; playerId: PlayerId }): Promise<Result<OrdersForTurn, GetOrdersError>> {
    const latestTurnSubQuery = this.db
      .select({ gameId: turnsTable.gameId, turn: turnsTable.turn })
      .from(turnsTable)
      .where(eq(turnsTable.gameId, gameId))
      .orderBy(desc(turnsTable.turn))
      .limit(1)
      .as("latest_turn")

    const orderRows = await Result.tryCatch(
      this.db
        .select({ turn: latestTurnSubQuery.turn, order: ordersTable })
        .from(latestTurnSubQuery)
        .leftJoin(
          ordersTable,
          and(
            eq(ordersTable.gameId, latestTurnSubQuery.gameId),
            eq(ordersTable.turn, latestTurnSubQuery.turn),
            eq(ordersTable.playerId, playerId),
          ),
        )
        .orderBy(ordersTable.id),
    )
    if (Result.isFailure(orderRows)) {
      this.logger.error("Could not read orders", { gameId, playerId, error: orderRows.error })
      return Result.Failure(GetOrdersError.UNKNOWN)
    }

    const orderRow = orderRows.value[0]
    if (orderRow === undefined) {
      return Result.Failure(GetOrdersError.TURN_NOT_FOUND)
    }

    const playerOrders = OrdersForTurnSchema.safeParse({
      turn: orderRow.turn,
      orders: orderRows.value
        .flatMap(({ order }) => (order !== null && isCommittedOrder(order) ? [order] : []))
        .map(({ details, ...columns }) => ({ ...details, ...columns })),
    })
    if (!playerOrders.success) {
      this.logger.error("Invalid persisted orders", { gameId, playerId, error: playerOrders.error })
      return Result.Failure(GetOrdersError.CORRUPTED_DATA)
    }

    return Result.Success(playerOrders.data)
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

  public async getConstructionContext(
    { context, planetId }: { context: OrdersForUpdate; planetId: PlanetId },
    tx: Transaction,
  ): Promise<BuildOrderContext> {
    const { gameId, playerId } = context
    const [player] = await tx
      .select({ credits: playersTable.credits })
      .from(playersTable)
      .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, playerId)))
    Assert.isDefined(player?.credits)

    const [planet] = await tx
      .select({ id: planetsTable.id, area: planetsTable.area, ownerPlayerId: planetsTable.ownerPlayerId })
      .from(planetsTable)
      .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, planetId)))
    const buildings = await getGameBuildings(gameId, tx, planetId)
    const orders = await getConstructionOrders(context, tx)
    return { playerId, credits: player.credits, planet, buildings, orders }
  }

  public async insertOrder(
    { context, id, type, ...details }: { context: OrdersForUpdate; id: OrderId } & OrderDetails,
    tx: Transaction,
  ): Promise<void> {
    const storedDetails = type === OrderType.BUILD_STRUCTURE ? { ...details, constructionValidated: true as const } : details
    await tx.insert(ordersTable).values({ ...context, id, type, details: storedDetails })
  }

  public async cancelOrder({ context, orderId }: { context: OrdersForUpdate; orderId: OrderId }, tx: Transaction): Promise<void> {
    await tx
      .delete(ordersTable)
      .where(
        and(
          eq(ordersTable.gameId, context.gameId),
          eq(ordersTable.id, orderId),
          eq(ordersTable.turn, context.turn),
          eq(ordersTable.playerId, context.playerId),
        ),
      )
  }

  public async getReadinessForUpdate(
    { gameId, turn, playerId }: { gameId: GameId; turn: TurnNumber; playerId: PlayerId },
    tx: Transaction,
  ): Promise<ReadinessForUpdate> {
    const gameTurns = await tx
      .select({
        gameId: turnsTable.gameId,
        turn: turnsTable.turn,
        endsAt: turnsTable.endsAt,
      })
      .from(turnsTable)
      .where(
        and(
          eq(turnsTable.gameId, gameId),
          eq(turnsTable.turn, turn),
          eq(turnsTable.status, TurnStatus.COLLECTING_ACTIONS),
          gt(turnsTable.endsAt, this.clock.now()),
        ),
      )
      .for("no key update")
    Assert.isTrue(gameTurns.length <= 1)

    const gameTurn = gameTurns[0]
    if (gameTurn === undefined) {
      throw new UpdateReadinessRollbackError(UpdateReadinessError.TURN_NOT_OPEN)
    }

    const players = await tx
      .select({ id: playersTable.playerId, isReady: playersTable.isReady })
      .from(playersTable)
      .where(eq(playersTable.gameId, gameId))
    Assert.isTrue(players.some((player) => player.id === playerId))

    return branded({ gameId, turn, playerId, players })
  }

  public async updateReadiness({ context, isReady }: { context: ReadinessForUpdate; isReady: boolean }, tx: Transaction): Promise<void> {
    await tx
      .update(playersTable)
      .set({ isReady })
      .where(and(eq(playersTable.gameId, context.gameId), eq(playersTable.playerId, context.playerId)))
  }

  public async closeTurn({ context, closedAt }: { context: ReadinessForUpdate; closedAt: Date }, tx: Transaction): Promise<void> {
    await tx
      .update(turnsTable)
      .set({ closedAt, status: TurnStatus.AWAITING_PROCESSING })
      .where(and(eq(turnsTable.gameId, context.gameId), eq(turnsTable.turn, context.turn)))

    await tx
      .update(turnsProcessingTable)
      .set({ scheduledFor: closedAt })
      .where(and(eq(turnsProcessingTable.gameId, context.gameId), eq(turnsProcessingTable.turn, context.turn)))
  }
}

function toGalaxyModel({
  stars,
  planets,
}: {
  stars: ReadonlyArray<typeof starsTable.$inferSelect>
  planets: ReadonlyArray<typeof planetsTable.$inferSelect>
}): PlayerView["galaxy"] {
  const planetsByStarId = Map.groupBy(planets, (planet) => planet.starId)
  const systems = stars.map((star) => ({
    star: toStarModel(star),
    planets: planetsByStarId.get(star.id) ?? [],
  }))

  return { systems }
}

function toStarModel({ id, name, preset, coordinates, x, y }: typeof starsTable.$inferSelect): Star {
  return { id, name, preset, coordinates, x, y }
}
