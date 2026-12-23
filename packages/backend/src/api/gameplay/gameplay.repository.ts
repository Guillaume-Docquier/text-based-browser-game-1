import { type Branded, Assert, branded, type Logger, Result } from "@guillaume-docquier/tools-ts"
import { and, desc, eq, gt, ne } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import type { PlanetObservation } from "shared/domain/observations/PlanetObservation.ts"
import type { StarObservation } from "shared/domain/observations/StarObservation.ts"
import type { OrderId } from "shared/domain/orders/OrderId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import type { Planet } from "shared/domain/world/planets/Planet.ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import type { Star } from "shared/domain/world/stars/Star.ts"
import type { Clock } from "#lib/Clock.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { PostgresRepository } from "#lib/db/PostgresRepository.ts"
import {
  ordersTable,
  planetsTable,
  playerPlanetObservationsTable,
  playersTable,
  playerStarObservationsTable,
  starsTable,
  turnsTable,
  turnsProcessingTable,
} from "#lib/db/schema.ts"
import { getVisibleGameShips } from "#lib/db/world/ships/gameShips.ts"
import { GetPlayerViewError, GetPlayerViewRollbackError } from "./getPlayerView/getPlayerView.error.ts"
import type { PlayerView } from "./getPlayerView/PlayerView.ts"
import { GetOrdersError } from "./orders/getOrders.error.ts"
import { OrdersForTurnSchema, type OrdersForTurn } from "./orders/OrdersForTurn.ts"
import type { OrdersForUpdate } from "./submitOrder.repository.ts"
import { GetTurnStateError } from "./turnState/getTurnState.error.ts"
import type { TurnState } from "./turnState/TurnState.ts"
import { UpdateReadinessError, UpdateReadinessRollbackError } from "./updateReadiness/updateReadiness.error.ts"

type PublicStar = Pick<Star, "id" | "coordinates" | "x" | "y">
type PublicPlanet = Pick<Planet, "id" | "coordinates" | "x" | "y" | "size" | "areaMin" | "areaMax"> & { starId: Star["id"] }

export type PlayerViewSnapshot = Pick<PlayerView, "gameId" | "turn" | "player" | "opponents"> & {
  stars: ReadonlyArray<{ star: PublicStar; observation: StarObservation | null }>
  planets: ReadonlyArray<{ planet: PublicPlanet; observation: PlanetObservation | null }>
  ships: readonly Ship[]
}

export type ReadinessForUpdate = Branded<
  "ReadinessForUpdate",
  Readonly<{
    gameId: GameId
    playerId: PlayerId
    turn: TurnNumber
    players: ReadonlyArray<{ id: PlayerId; isReady: boolean }>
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

  public async getPlayerViewSnapshot(
    { gameId, playerId }: { gameId: GameId; playerId: PlayerId },
    db: PostgresRepository["db"] = this.db,
  ): Promise<Result<PlayerViewSnapshot, GetPlayerViewError>> {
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

          const [player] = await tx
            .select({
              id: playersTable.playerId,
              color: playersTable.color,
              credits: playersTable.credits,
              visibleShipIds: playersTable.visibleShipIds,
            })
            .from(playersTable)
            .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, playerId)))
          Assert.isDefined(player)
          Assert.isDefined(player.credits)

          const opponents = await tx
            .select({ id: playersTable.playerId, color: playersTable.color })
            .from(playersTable)
            .where(and(eq(playersTable.gameId, gameId), ne(playersTable.playerId, playerId)))

          return {
            gameId,
            turn: turn.turn,
            player: { id: player.id, color: player.color, credits: player.credits },
            opponents: Object.fromEntries(opponents.map((opponent) => [opponent.id, opponent])),
            ...(await readGalaxy(gameId, playerId, tx)),
            ships: await getVisibleGameShips(gameId, player.visibleShipIds, tx),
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
      orders: orderRows.value.flatMap(({ order }) => order ?? []).map(({ details, ...columns }) => ({ ...details, ...columns })),
    })
    if (!playerOrders.success) {
      this.logger.error("Invalid persisted orders", { gameId, playerId, error: playerOrders.error })
      return Result.Failure(GetOrdersError.CORRUPTED_DATA)
    }

    return Result.Success(playerOrders.data)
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

async function readGalaxy(gameId: GameId, playerId: PlayerId, tx: Transaction): Promise<Pick<PlayerViewSnapshot, "stars" | "planets">> {
  const starObservations = playerStarObservationsTable
  const stars = await tx
    .select({
      star: { id: starsTable.id, coordinates: starsTable.coordinates, x: starsTable.x, y: starsTable.y },
      observation: starObservations,
    })
    .from(starsTable)
    .leftJoin(
      starObservations,
      and(
        eq(starObservations.gameId, starsTable.gameId),
        eq(starObservations.playerId, playerId),
        eq(starObservations.starId, starsTable.id),
      ),
    )
    .where(eq(starsTable.gameId, gameId))
    .orderBy(starsTable.id)

  const planetObservations = playerPlanetObservationsTable
  const planets = await tx
    .select({
      planet: {
        id: planetsTable.id,
        starId: planetsTable.starId,
        coordinates: planetsTable.coordinates,
        x: planetsTable.x,
        y: planetsTable.y,
        size: planetsTable.size,
        areaMin: planetsTable.areaMin,
        areaMax: planetsTable.areaMax,
      },
      observation: planetObservations,
    })
    .from(planetsTable)
    .leftJoin(
      planetObservations,
      and(
        eq(planetObservations.gameId, planetsTable.gameId),
        eq(planetObservations.playerId, playerId),
        eq(planetObservations.planetId, planetsTable.id),
      ),
    )
    .where(eq(planetsTable.gameId, gameId))
    .orderBy(planetsTable.id)

  return { stars, planets }
}
