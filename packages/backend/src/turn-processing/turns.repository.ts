import { Assert, branded, type Branded, type Logger, Result, type RngState, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { and, asc, eq, isNull, lte, sql } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { GameState } from "shared/domain/games/GameState.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import type { PlayerFogOfWarUpdate } from "shared/fog-of-war/computeFogOfWarUpdates.ts"
import type { GameStateDelta } from "shared/turn-resolution/game-state-deltas/GameStateDelta.ts"
import type { PlanetDelta } from "shared/turn-resolution/game-state-deltas/PlanetDelta.ts"
import type { PlayerDelta } from "shared/turn-resolution/game-state-deltas/PlayerDelta.ts"
import type { ResourceDelta } from "shared/turn-resolution/game-state-deltas/ResourceDelta.ts"
import type { ShipDelta } from "shared/turn-resolution/game-state-deltas/ShipDelta.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { persistFogOfWarUpdates } from "#lib/db/fog-of-war/persistFogOfWarUpdates.ts"
import { getOrdersForTurn } from "#lib/db/orders/getOrders.ts"
import { PostgresRepository } from "#lib/db/PostgresRepository.ts"
import {
  accountsTable,
  gamesTable,
  starsTable,
  planetsTable,
  playersTable,
  turnsProcessingTable,
  turnsTable,
  shipsTable,
  resourcesTable,
} from "#lib/db/schema.ts"
import { getGameBuildings } from "#lib/db/world/buildings/getGameBuildings.ts"
import { insertGameBuildings } from "#lib/db/world/buildings/insertGameBuildings.ts"
import { insertGameResources, getGameResources, resourceLocationColumns } from "#lib/db/world/resources/gameResources.ts"
import { getGameShips, insertGameShips, removeGameShips, shipNavigationColumns } from "#lib/db/world/ships/gameShips.ts"
import { couldNot } from "#lib/errors.ts"

export type TurnForProcessing = Branded<
  "TurnForProcessing",
  {
    gameId: GameId
    turn: TurnNumber
  }
>

export type StartTurnProcessingModel = {
  turn: TurnForProcessing
  processingStartedAt: Date
}

export type TurnToProcessModel = GameState & {
  readonly closedAt: Date
  readonly turnInterval: Time
  readonly rngState: RngState<number>
}

export type ProcessedTurnModel = {
  gameStateDelta: GameStateDelta
  fogOfWarUpdates: readonly PlayerFogOfWarUpdate[]
  processedAt: Date
  rngState: RngState<number>
  processedTurn: TurnNumber
  nextTurnScheduledFor: Date
}

export class TurnsRepository extends PostgresRepository {
  private readonly logger: Logger

  public constructor({ logger, db }: { logger: Logger; db: PostgresRepository["db"] }) {
    super({ db })
    this.logger = logger.child({ scope: "turns-repository" })
  }

  public async moveDueTurnsToAwaitingProcessing({ since }: { since: Date }, db: PostgresRepository["db"] = this.db): Promise<void> {
    await db
      .update(turnsTable)
      .set({ status: TurnStatus.AWAITING_PROCESSING, closedAt: turnsTable.endsAt })
      .where(and(eq(turnsTable.status, TurnStatus.COLLECTING_ACTIONS), lte(turnsTable.endsAt, since)))
  }

  public async getNextTurnForProcessing({ since }: { since: Date }, tx: Transaction): Promise<TurnForProcessing | undefined> {
    const turnToProcessRows = await tx
      .select({
        gameId: turnsProcessingTable.gameId,
        turn: turnsProcessingTable.turn,
      })
      .from(turnsProcessingTable)
      .where(and(lte(turnsProcessingTable.scheduledFor, since), isNull(turnsProcessingTable.processingStartedAt)))
      .orderBy(asc(turnsProcessingTable.scheduledFor))
      .limit(1)
      .for("no key update", { skipLocked: true })

    const turnToProcess = turnToProcessRows[0]
    if (turnToProcess === undefined) {
      return turnToProcess
    }

    return branded(turnToProcess)
  }

  public async startTurnProcessing(startTurnProcessingModel: StartTurnProcessingModel, tx: Transaction): Promise<TurnToProcessModel> {
    const turns = await tx
      .update(turnsTable)
      .set({ status: TurnStatus.PROCESSING })
      .where(
        and(
          eq(turnsTable.gameId, startTurnProcessingModel.turn.gameId),
          eq(turnsTable.turn, startTurnProcessingModel.turn.turn),
          eq(turnsTable.status, TurnStatus.AWAITING_PROCESSING),
        ),
      )
      .returning({
        rngGeneratorState: turnsTable.rngGeneratorState,
        rngSpareNormal: turnsTable.rngSpareNormal,
        closedAt: turnsTable.closedAt,
        endsAt: turnsTable.endsAt,
      })
    Assert.isTrue(turns.length === 1)
    const turn = turns[0]
    Assert.isDefined(turn)
    Assert.isDefined(turn.closedAt)

    const processingRows = await tx
      .update(turnsProcessingTable)
      .set({ processingStartedAt: startTurnProcessingModel.processingStartedAt })
      .where(
        and(
          eq(turnsProcessingTable.gameId, startTurnProcessingModel.turn.gameId),
          eq(turnsProcessingTable.turn, startTurnProcessingModel.turn.turn),
          isNull(turnsProcessingTable.processingStartedAt),
        ),
      )
      .returning({ scheduledFor: turnsProcessingTable.scheduledFor })
    Assert.isTrue(processingRows.length === 1)
    Assert.isDefined(processingRows[0])

    const games = await tx
      .select({ turnIntervalSeconds: gamesTable.turnIntervalSeconds })
      .from(gamesTable)
      .where(eq(gamesTable.id, startTurnProcessingModel.turn.gameId))
    Assert.isTrue(games.length === 1)
    Assert.isDefined(games[0])

    const { gameId } = startTurnProcessingModel.turn
    const players = await loadPlayers(gameId, tx)
    const planets = await tx.select().from(planetsTable).where(eq(planetsTable.gameId, gameId)).orderBy(asc(planetsTable.id))
    const buildings = await getGameBuildings(gameId, tx)
    const orders = await getOrdersForTurn(gameId, startTurnProcessingModel.turn.turn, tx)

    return {
      ...startTurnProcessingModel.turn,
      closedAt: turn.closedAt,
      turnInterval: Time.create(games[0].turnIntervalSeconds, UnitOfTime.SECONDS),
      rngState: {
        generatorState: turn.rngGeneratorState,
        spareNormal: turn.rngSpareNormal,
      },
      players,
      planets,
      stars: await tx.select().from(starsTable).where(eq(starsTable.gameId, gameId)),
      inventory: await getGameResources(gameId, tx),
      ships: await getGameShips(gameId, tx),
      buildings,
      orders,
    }
  }

  public async resetProcessingAttempt(
    turn: { gameId: GameId; turn: TurnNumber },
    db: PostgresRepository["db"] = this.db,
  ): Promise<Result<{ reset: true }, string>> {
    const turnResult = await Result.tryCatch(
      db.transaction(async (tx) => {
        const processingRows = await tx
          .update(turnsProcessingTable)
          .set({ processingStartedAt: null })
          .where(
            and(
              eq(turnsProcessingTable.gameId, turn.gameId),
              eq(turnsProcessingTable.turn, turn.turn),
              isNull(turnsProcessingTable.processingEndedAt),
            ),
          )
          .returning()
        Assert.isTrue(processingRows.length === 1)

        const turns = await tx
          .update(turnsTable)
          .set({ status: TurnStatus.AWAITING_PROCESSING })
          .where(and(eq(turnsTable.gameId, turn.gameId), eq(turnsTable.turn, turn.turn), eq(turnsTable.status, TurnStatus.PROCESSING)))
          .returning()
        Assert.isTrue(turns.length === 1)
      }),
    )
    if (Result.isFailure(turnResult)) {
      this.logger.error("Could not reset turn processing", { turn, error: turnResult.error })
      return Result.Failure(couldNot("reset turn processing"))
    }

    return Result.Success({ reset: true })
  }

  public async saveProcessedTurn(
    processedTurnModel: ProcessedTurnModel,
    db: PostgresRepository["db"] = this.db,
  ): Promise<Result<{ saved: true }, string>> {
    const { gameStateDelta, processedTurn } = processedTurnModel
    const { gameId, nextTurn } = gameStateDelta
    const saveResult = await Result.tryCatch(
      db.transaction(async (tx) => {
        const updatedTurns = await tx
          .update(turnsTable)
          .set({ status: TurnStatus.COMPLETED })
          .where(and(eq(turnsTable.gameId, gameId), eq(turnsTable.turn, processedTurn), eq(turnsTable.status, TurnStatus.PROCESSING)))
          .returning()
        Assert.isTrue(updatedTurns.length === 1)

        const updatedProcessingRows = await tx
          .update(turnsProcessingTable)
          .set({ processingEndedAt: processedTurnModel.processedAt })
          .where(
            and(
              eq(turnsProcessingTable.gameId, gameId),
              eq(turnsProcessingTable.turn, processedTurn),
              isNull(turnsProcessingTable.processingEndedAt),
            ),
          )
          .returning()
        Assert.isTrue(updatedProcessingRows.length === 1)

        await applyGameStateDelta(gameStateDelta, tx)
        await tx.update(playersTable).set({ isReady: false }).where(eq(playersTable.gameId, gameId))

        const insertedTurns = await tx
          .insert(turnsTable)
          .values({
            gameId,
            turn: nextTurn,
            status: TurnStatus.COLLECTING_ACTIONS,
            startedAt: processedTurnModel.processedAt,
            endsAt: processedTurnModel.nextTurnScheduledFor,
            rngGeneratorState: processedTurnModel.rngState.generatorState,
            rngSpareNormal: processedTurnModel.rngState.spareNormal,
          })
          .returning()
        Assert.isTrue(insertedTurns.length === 1)

        await persistFogOfWarUpdates(tx, gameId, processedTurnModel.fogOfWarUpdates)
        await tx.insert(turnsProcessingTable).values({
          gameId,
          turn: nextTurn,
          scheduledFor: processedTurnModel.nextTurnScheduledFor,
        })
      }),
    )

    if (Result.isFailure(saveResult)) {
      this.logger.error("Could not save processed turn", { gameId, turn: processedTurn, error: saveResult.error })
      return Result.Failure(couldNot("save processed turn"))
    }

    return Result.Success({ saved: true })
  }
}

async function applyGameStateDelta(
  { gameId, players, newBuildings, newResources, resources, newShips, ships, removedShipIds, planets }: GameStateDelta,
  tx: Transaction,
): Promise<void> {
  await insertGameShips(gameId, newShips, tx)
  await updateGameShips(gameId, ships.values(), tx)
  await removeGameShips(gameId, removedShipIds, tx)

  await insertGameResources(gameId, newResources, tx)
  await updateGameResources(gameId, resources.values(), tx)

  await insertGameBuildings(gameId, newBuildings, tx)

  await updateGamePlanets(gameId, planets.values(), tx)

  await updateGamePlayers(gameId, players.values(), tx)
}

export async function updateGameShips(gameId: GameId, deltas: Iterable<ShipDelta>, tx: Transaction): Promise<void> {
  for (const delta of deltas) {
    const updated = await tx
      .update(shipsTable)
      .set(shipDeltaToRow(delta))
      .where(and(eq(shipsTable.gameId, gameId), eq(shipsTable.id, delta.id)))
      .returning({ id: shipsTable.id })
    Assert.isTrue(updated.length === 1)
  }
}

function shipDeltaToRow({ id: _id, navigation, ...changes }: ShipDelta): Partial<typeof shipsTable.$inferSelect> {
  return navigation === undefined ? changes : { ...changes, ...shipNavigationColumns(navigation) }
}

export async function updateGameResources(gameId: GameId, deltas: Iterable<ResourceDelta>, tx: Transaction): Promise<void> {
  for (const delta of deltas) {
    const updated = await tx
      .update(resourcesTable)
      .set(resourceDeltaToRow(delta))
      .where(and(eq(resourcesTable.gameId, gameId), eq(resourcesTable.id, delta.id)))
      .returning({ id: resourcesTable.id })
    Assert.isTrue(updated.length === 1)
  }
}

function resourceDeltaToRow({ id: _id, location, ...changes }: ResourceDelta): Partial<typeof resourcesTable.$inferSelect> {
  return { ...changes, ...resourceLocationColumns(location) }
}

async function updateGamePlanets(gameId: GameId, deltas: Iterable<PlanetDelta>, tx: Transaction): Promise<void> {
  for (const { id, ...changes } of deltas) {
    const updated = await tx
      .update(planetsTable)
      .set(changes)
      .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, id)))
      .returning({ id: planetsTable.id })
    Assert.isTrue(updated.length === 1)
  }
}

async function updateGamePlayers(gameId: GameId, deltas: Iterable<PlayerDelta>, tx: Transaction): Promise<void> {
  for (const playerDelta of deltas) {
    const updated = await tx
      .update(playersTable)
      .set({ credits: sql`${playersTable.credits} + ${playerDelta.creditsDelta}` })
      .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, playerDelta.id)))
      .returning({ id: playersTable.playerId })
    Assert.isTrue(updated.length === 1)
  }
}

async function loadPlayers(gameId: GameId, tx: Transaction): Promise<GameState["players"]> {
  const playerRows = await tx
    .select({ id: playersTable.playerId, alias: accountsTable.alias, color: playersTable.color, credits: playersTable.credits })
    .from(playersTable)
    .innerJoin(accountsTable, eq(accountsTable.id, playersTable.playerId))
    .where(eq(playersTable.gameId, gameId))
    .orderBy(asc(playersTable.playerId))
  return playerRows.map(({ credits, ...player }) => {
    Assert.isDefined(credits)
    return { ...player, credits }
  })
}
