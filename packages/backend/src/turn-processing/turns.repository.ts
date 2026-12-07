import { Assert, branded, type Branded, type Logger, Result, type RngState, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { type SQLWrapper, and, asc, eq, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { swarmProgress } from "shared/domain/world/dysonSwarm.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import type { ItemLocation, LocatedItem } from "shared/domain/world/warehouse.ts"
import { endingAfterTurn } from "shared/turn-resolution/endingAfterTurn.ts"
import type { TurnResolution } from "shared/turn-resolution/resolveTurn.ts"
import type { TurnState } from "shared/turn-resolution/TurnState.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { OrdersRepository } from "#lib/db/orders.repository.ts"
import { PlanetObservationsRepository } from "#lib/db/planetObservations.repository.ts"
import { PostgresRepository } from "#lib/db/PostgresRepository.ts"
import {
  itemsTable,
  itemHaulLegsTable,
  shipsTable,
  buildingsTable,
  gamesTable,
  planetsTable,
  playersTable,
  turnsProcessingTable,
  turnsTable,
} from "#lib/db/schema.ts"
import { couldNot } from "#lib/errors.ts"
import { readClosedTurn } from "./readClosedTurn.ts"

export type TurnForProcessing = Branded<
  "TurnForProcessing",
  {
    gameId: GameId
    turn: number
  }
>

export type StartTurnProcessingModel = {
  turn: TurnForProcessing
  processingStartedAt: Date
}

export type TurnToProcessModel = TurnState & {
  readonly closedAt: Date
  readonly turnInterval: Time
  readonly rngState: RngState<number>
}

export type ProcessedTurnModel = TurnResolution & {
  gameId: GameId
  turn: number
  processedAt: Date
  rngState: RngState<number>
  nextTurn: number
  nextTurnScheduledFor: Date
}

export class TurnsRepository extends PostgresRepository {
  private readonly logger: Logger

  public constructor({ logger, db }: { logger: Logger; db: PostgresRepository["db"] }) {
    super({ db })
    this.logger = logger.child({ scope: "turns-repository" })
  }

  private activeGames(db: Pick<Transaction, "select">): SQLWrapper {
    return db.select({ id: gamesTable.id }).from(gamesTable).where(eq(gamesTable.status, GameStatus.IN_PROGRESS))
  }

  public async moveDueTurnsToAwaitingProcessing({ since }: { since: Date }, db: PostgresRepository["db"] = this.db): Promise<void> {
    await db
      .update(turnsTable)
      .set({ status: TurnStatus.AWAITING_PROCESSING, closedAt: turnsTable.endsAt })
      .where(
        and(
          eq(turnsTable.status, TurnStatus.COLLECTING_ACTIONS),
          lte(turnsTable.endsAt, since),
          inArray(turnsTable.gameId, this.activeGames(db)),
        ),
      )
  }

  public async getNextTurnForProcessing({ since }: { since: Date }, tx: Transaction): Promise<TurnForProcessing | undefined> {
    const turnToProcessRows = await tx
      .select({
        gameId: turnsProcessingTable.gameId,
        turn: turnsProcessingTable.turn,
      })
      .from(turnsProcessingTable)
      .where(
        and(
          lte(turnsProcessingTable.scheduledFor, since),
          isNull(turnsProcessingTable.processingStartedAt),
          inArray(turnsProcessingTable.gameId, this.activeGames(tx)),
        ),
      )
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
          inArray(turnsTable.gameId, this.activeGames(tx)),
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

    const target = startTurnProcessingModel.turn
    return {
      ...(await readClosedTurn(target, tx)),
      closedAt: turn.closedAt,
      turnInterval: Time.create(games[0].turnIntervalSeconds, UnitOfTime.SECONDS),
      rngState: { generatorState: turn.rngGeneratorState, spareNormal: turn.rngSpareNormal },
    }
  }

  public async resetProcessingAttempt(
    turn: { gameId: GameId; turn: number },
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
          .where(
            and(
              eq(turnsTable.gameId, turn.gameId),
              eq(turnsTable.turn, turn.turn),
              eq(turnsTable.status, TurnStatus.PROCESSING),
              inArray(turnsTable.gameId, this.activeGames(tx)),
            ),
          )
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
    const saveResult = await Result.tryCatch(
      db.transaction(async (tx) => {
        const updatedTurns = await tx
          .update(turnsTable)
          .set({ status: TurnStatus.COMPLETED })
          .where(
            and(
              eq(turnsTable.gameId, processedTurnModel.gameId),
              eq(turnsTable.turn, processedTurnModel.turn),
              eq(turnsTable.status, TurnStatus.PROCESSING),
              inArray(turnsTable.gameId, this.activeGames(tx)),
            ),
          )
          .returning()
        Assert.isTrue(updatedTurns.length === 1)

        const updatedProcessingRows = await tx
          .update(turnsProcessingTable)
          .set({ processingEndedAt: processedTurnModel.processedAt })
          .where(
            and(
              eq(turnsProcessingTable.gameId, processedTurnModel.gameId),
              eq(turnsProcessingTable.turn, processedTurnModel.turn),
              isNull(turnsProcessingTable.processingEndedAt),
            ),
          )
          .returning()
        Assert.isTrue(updatedProcessingRows.length === 1)

        await new OrdersRepository(tx).clearTurn(processedTurnModel)
        for (const { planetId, shipId, playerId } of processedTurnModel.claimedPlanets) {
          const assigned = await tx
            .update(planetsTable)
            .set({ ownerPlayerId: playerId })
            .where(
              and(eq(planetsTable.gameId, processedTurnModel.gameId), eq(planetsTable.id, planetId), isNull(planetsTable.ownerPlayerId)),
            )
            .returning({ id: planetsTable.id })
          Assert.isTrue(assigned.length === 1)
          const consumed = await tx
            .delete(shipsTable)
            .where(
              and(
                eq(shipsTable.gameId, processedTurnModel.gameId),
                eq(shipsTable.id, shipId),
                eq(shipsTable.ownerPlayerId, playerId),
                eq(shipsTable.planetId, planetId),
              ),
            )
            .returning({ id: shipsTable.id })
          Assert.isTrue(consumed.length === 1)
        }
        for (let i = 0; i < processedTurnModel.haulLegs.length; i += 1000) {
          await tx.insert(itemHaulLegsTable).values(
            processedTurnModel.haulLegs.slice(i, i + 1000).map((leg) => ({
              gameId: processedTurnModel.gameId,
              turn: processedTurnModel.turn,
              ...leg,
            })),
          )
        }
        for (const { shipId, station, trip } of processedTurnModel.shipUpdates) {
          await tx
            .update(shipsTable)
            .set({
              planetId: station?.kind === "planet" ? branded<PlanetId>(station.id) : null,
              starId: station?.kind === "star" ? branded<StarId>(station.id) : null,
              trip,
            })
            .where(and(eq(shipsTable.gameId, processedTurnModel.gameId), eq(shipsTable.id, shipId)))
        }
        if (processedTurnModel.shipsToLaunch.length > 0) {
          await tx
            .insert(shipsTable)
            .values(processedTurnModel.shipsToLaunch.map((ship) => ({ ...ship, gameId: processedTurnModel.gameId })))
        }
        if (processedTurnModel.buildingsToPlace.length > 0) {
          await tx
            .insert(buildingsTable)
            .values(processedTurnModel.buildingsToPlace.map((building) => ({ ...building, gameId: processedTurnModel.gameId })))
        }
        for (const effect of processedTurnModel.inventoryEffects) {
          const t = itemsTable
          if (effect.type === "transferItem") {
            const from = effect.from
            const source =
              from.kind === "warehouse"
                ? eq(t.planetId, from.planetId)
                : from.kind === "cargo"
                  ? eq(t.shipId, from.shipId)
                  : eq(t.starId, SUN_ID)
            const moved = await tx
              .update(t)
              .set({
                ...locationColumns(effect.to),
                ownerPlayerId: effect.ownerPlayerId,
                deliveredTurn: effect.delivery?.turn ?? null,
                deliveringPlayerId: effect.delivery?.playerId ?? null,
              })
              .where(and(eq(t.gameId, processedTurnModel.gameId), eq(t.id, effect.itemId), source))
              .returning({ id: t.id })
            Assert.isTrue(moved.length === 1)
          } else {
            const consumed = await tx
              .delete(t)
              .where(and(eq(t.gameId, processedTurnModel.gameId), inArray(t.id, effect.itemIds)))
              .returning({ id: t.id })
            Assert.isTrue(consumed.length === effect.itemIds.length)
            await tx.insert(t).values(itemRow(processedTurnModel.gameId, effect.item))
          }
        }
        for (const batch of processedTurnModel.metalBatches) {
          await tx
            .update(planetsTable)
            .set({ remainingMetalDeposit: batch.remainingMetalDeposit })
            .where(and(eq(planetsTable.gameId, processedTurnModel.gameId), eq(planetsTable.id, batch.planetId)))
          await tx.insert(itemsTable).values(batch.items.map((item) => itemRow(processedTurnModel.gameId, item)))
        }
        for (const [playerId, creditChange] of processedTurnModel.creditChanges) {
          await tx
            .update(playersTable)
            .set({ creditBalance: sql`${playersTable.creditBalance} + ${creditChange}::numeric` })
            .where(and(eq(playersTable.gameId, processedTurnModel.gameId), eq(playersTable.playerId, playerId)))
        }

        const { gameId, turn } = processedTurnModel
        const [game] = await tx.select({ target: gamesTable.swarmTarget }).from(gamesTable).where(eq(gamesTable.id, gameId))
        Assert.isDefined(game)
        Assert.isTrue(game.target !== null)
        const delivered = await tx
          .select({
            type: itemsTable.type,
            turn: itemsTable.deliveredTurn,
            playerId: itemsTable.deliveringPlayerId,
          })
          .from(itemsTable)
          .where(
            and(
              eq(itemsTable.gameId, gameId),
              eq(itemsTable.starId, SUN_ID),
              isNotNull(itemsTable.deliveredTurn),
              lte(itemsTable.deliveredTurn, turn),
            ),
          )
        const progress = swarmProgress(
          delivered.map(({ type, turn, playerId }) => {
            Assert.isTrue(turn !== null && playerId !== null)
            return { type, delivery: { turn, playerId } }
          }),
        )
        const outcome = endingAfterTurn(turn, progress, game.target)
        await new PlanetObservationsRepository(tx).saveObservations(
          gameId,
          outcome === null ? processedTurnModel.nextTurn : turn,
          processedTurnModel.surveyedPlanets,
        )
        await tx.update(playersTable).set({ isReady: false }).where(eq(playersTable.gameId, processedTurnModel.gameId))

        if (outcome !== null) {
          await tx
            .update(gamesTable)
            .set({ status: GameStatus.ENDED, outcome, finalTurn: turn, endedAt: processedTurnModel.processedAt })
            .where(eq(gamesTable.id, gameId))
          return
        }

        const insertedTurns = await tx
          .insert(turnsTable)
          .values({
            gameId: processedTurnModel.gameId,
            turn: processedTurnModel.nextTurn,
            status: TurnStatus.COLLECTING_ACTIONS,
            startedAt: processedTurnModel.processedAt,
            endsAt: processedTurnModel.nextTurnScheduledFor,
            rngGeneratorState: processedTurnModel.rngState.generatorState,
            rngSpareNormal: processedTurnModel.rngState.spareNormal,
          })
          .returning()
        Assert.isTrue(insertedTurns.length === 1)

        await tx.insert(turnsProcessingTable).values({
          gameId: processedTurnModel.gameId,
          turn: processedTurnModel.nextTurn,
          scheduledFor: processedTurnModel.nextTurnScheduledFor,
        })
      }),
    )

    if (Result.isFailure(saveResult)) {
      this.logger.error("Could not save processed turn", { processedTurn: processedTurnModel, error: saveResult.error })
      return Result.Failure(couldNot("save processed turn"))
    }

    return Result.Success({ saved: true })
  }
}

function locationColumns(location: ItemLocation): Pick<typeof itemsTable.$inferSelect, "planetId" | "shipId" | "starId"> {
  return {
    planetId: location.kind === "warehouse" ? location.planetId : null,
    shipId: location.kind === "cargo" ? location.shipId : null,
    starId: location.kind === "sun" ? SUN_ID : null,
  }
}
function itemRow(gameId: GameId, item: LocatedItem): typeof itemsTable.$inferInsert {
  return {
    ...locationColumns(item.location),
    gameId,
    id: item.id,
    type: item.type,
    producedTurn: item.producedTurn,
    originPlanetId: item.originPlanetId,
    originSite: item.originSite,
    ownerPlayerId: item.ownerPlayerId,
    producerPlayerId: item.type === "METAL" ? item.producerPlayerId : item.refinerPlayerId,
    components: item.type === "ALLOY" ? item.components : null,
  }
}
