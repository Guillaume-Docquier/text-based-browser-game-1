import { Assert, branded, type Branded, type Logger, Result, type RngState, Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { type SQLWrapper, and, asc, eq, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BUILDING_DEFINITIONS } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { swarmProgress } from "shared/domain/world/dysonSwarm.ts"
import { Pile } from "shared/domain/world/Item.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { ALLOY_RECIPE } from "shared/domain/world/refiningRecipe.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { endingAfterTurn } from "shared/turn-resolution/endingAfterTurn.ts"
import type { TurnResolution } from "shared/turn-resolution/resolveTurn.ts"
import type { TurnState } from "shared/turn-resolution/TurnState.ts"
import { CargoRepository } from "#lib/db/cargo.repository.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { PlanetObservationsRepository } from "#lib/db/planetObservations.repository.ts"
import { PostgresRepository } from "#lib/db/PostgresRepository.ts"
import { RefineOrdersRepository } from "#lib/db/refineOrders.repository.ts"
import { ReleaseOrdersRepository } from "#lib/db/releaseOrders.repository.ts"
import {
  itemsTable,
  refineOrdersTable,
  itemHaulLegsTable,
  releaseOrdersTable,
  loadOrdersTable,
  unloadOrdersTable,
  releaseOrderItemsTable,
  shipsTable,
  claimOrdersTable,
  moveOrdersTable,
  buildingsTable,
  constructionOrdersTable,
  shipbuildOrdersTable,
  gamesTable,
  planetsTable,
  playersTable,
  turnsProcessingTable,
  turnsTable,
} from "#lib/db/schema.ts"
import { couldNot } from "#lib/errors.ts"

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
      ...target,
      ...(await this.coloniesAtTurnStart(target.gameId, tx)),
      ...(await this.buildingOrders(target, tx)),
      shipMoves: await this.shipMovements(target, tx),
      ...(await this.cargoTransfers(target, tx)),
      ...(await this.stockpileReleases(target, tx)),
      claims: await this.colonyClaims(target, tx),
      refining: await new RefineOrdersRepository(tx).snapshot(target.gameId, target.turn),
      closedAt: turn.closedAt,
      turnInterval: Time.create(games[0].turnIntervalSeconds, UnitOfTime.SECONDS),
      rngState: { generatorState: turn.rngGeneratorState, spareNormal: turn.rngSpareNormal },
    }
  }

  private async coloniesAtTurnStart(
    gameId: GameId,
    tx: Transaction,
  ): Promise<Pick<TurnState, "players" | "planets" | "buildings" | "mines">> {
    const players = await tx
      .select({ id: playersTable.playerId })
      .from(playersTable)
      .where(eq(playersTable.gameId, gameId))
      .orderBy(asc(playersTable.playerId))
    const planets = await tx
      .select({
        id: planetsTable.id,
        name: planetsTable.name,
        metalProduction: planetsTable.metalProduction,
        remainingMetalDeposit: planetsTable.remainingMetalDeposit,
        ownerPlayerId: planetsTable.ownerPlayerId,
        x: planetsTable.x,
        y: planetsTable.y,
      })
      .from(planetsTable)
      .where(eq(planetsTable.gameId, gameId))
      .orderBy(asc(planetsTable.id))

    const buildings = await tx
      .select({
        type: buildingsTable.type,
        planetId: buildingsTable.planetId,
        site: buildingsTable.site,
        mineOutput: buildingsTable.mineOutput,
      })
      .from(buildingsTable)
      .where(eq(buildingsTable.gameId, gameId))
      .orderBy(asc(buildingsTable.id))

    const mines = buildings
      .filter((b) => BUILDING_DEFINITIONS[b.type].extractsMetal)
      .map((b) => ({ planetId: b.planetId, site: b.site, pile: b.mineOutput ?? Pile.DROP_OFF }))
    return { players, planets, buildings, mines }
  }

  private async buildingOrders(
    { gameId, turn }: TurnForProcessing,
    tx: Transaction,
  ): Promise<Pick<TurnState, "constructionOrders" | "shipbuildOrders">> {
    const constructionOrders = await tx
      .select({
        planetId: constructionOrdersTable.planetId,
        playerId: constructionOrdersTable.playerId,
        type: constructionOrdersTable.type,
        site: constructionOrdersTable.site,
        cost: constructionOrdersTable.cost,
      })
      .from(constructionOrdersTable)
      .where(and(eq(constructionOrdersTable.gameId, gameId), eq(constructionOrdersTable.turn, turn)))
      .orderBy(asc(constructionOrdersTable.id))

    const yardOrders = shipbuildOrdersTable
    const shipbuildOrders = await tx
      .select({
        yardId: yardOrders.yardId,
        planetId: buildingsTable.planetId,
        playerId: yardOrders.playerId,
        type: yardOrders.type,
        cost: yardOrders.cost,
      })
      .from(yardOrders)
      .innerJoin(buildingsTable, and(eq(buildingsTable.gameId, yardOrders.gameId), eq(buildingsTable.id, yardOrders.yardId)))
      .where(and(eq(yardOrders.gameId, gameId), eq(yardOrders.turn, turn)))
      .orderBy(yardOrders.yardId)
    return { constructionOrders, shipbuildOrders }
  }

  private async shipMovements({ gameId, turn }: TurnForProcessing, tx: Transaction): Promise<TurnState["shipMoves"]> {
    const moves = await tx
      .select()
      .from(moveOrdersTable)
      .where(and(eq(moveOrdersTable.gameId, gameId), eq(moveOrdersTable.turn, turn)))
      .orderBy(moveOrdersTable.shipId)
    const underway = await tx
      .select({ shipId: shipsTable.id, playerId: shipsTable.ownerPlayerId, trip: shipsTable.trip })
      .from(shipsTable)
      .where(and(eq(shipsTable.gameId, gameId), isNotNull(shipsTable.trip)))
      .orderBy(shipsTable.id)
    const shipMoves = [
      ...moves.map((move) => ({ playerId: move.playerId, shipId: move.shipId, route: move.route, completedTurns: 0 })),
      ...underway.map(({ shipId, playerId, trip }) => {
        Assert.isTrue(trip !== null)
        return { shipId, playerId, ...trip }
      }),
    ]
    const travelCargo = await new CargoRepository(tx).manifests(
      gameId,
      shipMoves.map((move) => move.shipId),
    )
    return shipMoves.map((move) => ({ ...move, cargoIds: travelCargo.get(move.shipId) ?? [] }))
  }

  private async cargoTransfers(
    { gameId, turn }: TurnForProcessing,
    tx: Transaction,
  ): Promise<Pick<TurnState, "unloadOrders" | "unloadShips" | "loadOrders" | "loadShips" | "loadItems">> {
    const cargo = new CargoRepository(tx)
    const unloadOrders = await cargo.unloads(gameId, turn)
    const unloadShips = await cargo.ships(
      gameId,
      unloadOrders.map((o) => o.shipId),
    )
    const loadOrders = await cargo.orders(gameId, turn)
    const loadShips = await cargo.ships(
      gameId,
      loadOrders.map((o) => o.shipId),
    )
    const loadItems = await cargo.items(
      gameId,
      loadOrders.flatMap((o) => o.items.map((i) => i.id)),
    )
    return { unloadOrders, unloadShips, loadOrders, loadShips, loadItems }
  }

  private async stockpileReleases(target: TurnForProcessing, tx: Transaction): Promise<Pick<TurnState, "releaseOrders" | "releaseItems">> {
    const { gameId, turn } = target
    const releaseOrders = await new ReleaseOrdersRepository(tx).read(target)
    const lines = releaseOrderItemsTable
    const releaseItems = await tx
      .select({ id: itemsTable.id, producedTurn: itemsTable.producedTurn, pile: itemsTable.pile, planetId: itemsTable.planetId })
      .from(lines)
      .innerJoin(itemsTable, and(eq(lines.gameId, itemsTable.gameId), eq(lines.itemId, itemsTable.id)))
      .where(and(eq(lines.gameId, gameId), eq(lines.turn, turn)))
    return { releaseOrders, releaseItems }
  }

  private async colonyClaims({ gameId, turn }: TurnForProcessing, tx: Transaction): Promise<TurnState["claims"]> {
    const c = claimOrdersTable
    return await tx
      .select({
        planetId: c.planetId,
        shipId: c.shipId,
        playerId: c.playerId,
        ship: { type: shipsTable.type, ownerPlayerId: shipsTable.ownerPlayerId, planetId: shipsTable.planetId },
      })
      .from(c)
      .innerJoin(shipsTable, and(eq(c.gameId, shipsTable.gameId), eq(c.shipId, shipsTable.id)))
      .where(and(eq(c.gameId, gameId), eq(c.turn, turn)))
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

        await tx
          .delete(claimOrdersTable)
          .where(and(eq(claimOrdersTable.gameId, processedTurnModel.gameId), eq(claimOrdersTable.turn, processedTurnModel.turn)))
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
          await tx
            .delete(shipbuildOrdersTable)
            .where(and(eq(shipbuildOrdersTable.gameId, processedTurnModel.gameId), eq(shipbuildOrdersTable.turn, processedTurnModel.turn)))
        }
        if (processedTurnModel.shipUpdates.length > 0) {
          await tx
            .delete(moveOrdersTable)
            .where(and(eq(moveOrdersTable.gameId, processedTurnModel.gameId), eq(moveOrdersTable.turn, processedTurnModel.turn)))
        }
        if (processedTurnModel.buildingsToPlace.length > 0) {
          await tx
            .insert(buildingsTable)
            .values(processedTurnModel.buildingsToPlace.map((building) => ({ ...building, gameId: processedTurnModel.gameId })))
          await tx
            .delete(constructionOrdersTable)
            .where(
              and(eq(constructionOrdersTable.gameId, processedTurnModel.gameId), eq(constructionOrdersTable.turn, processedTurnModel.turn)),
            )
        }
        for (const order of processedTurnModel.unloads) {
          const sun = order.destination.kind === "star"
          const moved = await tx
            .update(itemsTable)
            .set({
              shipId: null,
              planetId: sun ? null : branded<PlanetId>(order.destination.id),
              starId: sun ? branded<StarId>(order.destination.id) : null,
              pile: order.pile,
              deliveredTurn: sun ? processedTurnModel.turn : null,
              deliveringPlayerId: sun ? order.playerId : null,
            })
            .where(
              and(
                eq(itemsTable.gameId, processedTurnModel.gameId),
                eq(itemsTable.shipId, order.shipId),
                inArray(itemsTable.id, order.itemIds),
              ),
            )
            .returning({ id: itemsTable.id })
          Assert.isTrue(moved.length === order.itemIds.length)
        }
        await tx
          .delete(unloadOrdersTable)
          .where(and(eq(unloadOrdersTable.gameId, processedTurnModel.gameId), eq(unloadOrdersTable.turn, processedTurnModel.turn)))
        for (const [shipId, awards] of Map.groupBy(processedTurnModel.loadedItems, (award) => award.shipId)) {
          const moved = await tx
            .update(itemsTable)
            .set({ shipId, planetId: null, pile: null })
            .where(
              and(
                eq(itemsTable.gameId, processedTurnModel.gameId),
                inArray(
                  itemsTable.id,
                  awards.map((award) => award.itemId),
                ),
                isNotNull(itemsTable.planetId),
              ),
            )
            .returning({ id: itemsTable.id })
          Assert.isTrue(moved.length === awards.length)
        }
        await tx
          .delete(loadOrdersTable)
          .where(and(eq(loadOrdersTable.gameId, processedTurnModel.gameId), eq(loadOrdersTable.turn, processedTurnModel.turn)))
        if (processedTurnModel.releasedItemIds.length > 0) {
          const moved = await tx
            .update(itemsTable)
            .set({ pile: Pile.PICKUP })
            .where(
              and(
                eq(itemsTable.gameId, processedTurnModel.gameId),
                eq(itemsTable.pile, Pile.DROP_OFF),
                inArray(itemsTable.id, processedTurnModel.releasedItemIds),
              ),
            )
            .returning({ id: itemsTable.id })
          Assert.isTrue(moved.length === processedTurnModel.releasedItemIds.length)
        }
        await tx
          .delete(releaseOrdersTable)
          .where(and(eq(releaseOrdersTable.gameId, processedTurnModel.gameId), eq(releaseOrdersTable.turn, processedTurnModel.turn)))
        for (const alloy of processedTurnModel.alloys) {
          const t = itemsTable
          const consumed = await tx
            .delete(t)
            .where(
              and(
                eq(t.gameId, processedTurnModel.gameId),
                eq(t.planetId, alloy.planetId),
                eq(t.type, ALLOY_RECIPE.input),
                eq(t.pile, Pile.DROP_OFF),
                inArray(
                  t.id,
                  alloy.components.map((i) => i.id),
                ),
              ),
            )
            .returning({ id: t.id })
          Assert.isTrue(consumed.length === alloy.components.length)
          await tx.insert(t).values({
            gameId: processedTurnModel.gameId,
            id: alloy.id,
            type: ALLOY_RECIPE.output,
            planetId: alloy.planetId,
            pile: alloy.pile,
            originPlanetId: alloy.planetId,
            originSite: alloy.site,
            producedTurn: processedTurnModel.turn,
            producerPlayerId: alloy.refinerPlayerId,
            components: alloy.components,
          })
        }
        await tx
          .delete(refineOrdersTable)
          .where(and(eq(refineOrdersTable.gameId, processedTurnModel.gameId), eq(refineOrdersTable.turn, processedTurnModel.turn)))
        for (const batch of processedTurnModel.metalBatches) {
          await tx
            .update(planetsTable)
            .set({ remainingMetalDeposit: batch.remainingMetalDeposit })
            .where(and(eq(planetsTable.gameId, processedTurnModel.gameId), eq(planetsTable.id, batch.planetId)))
          await tx.insert(itemsTable).values(
            batch.items.map((item) => ({
              id: item.id,
              type: item.type,
              producerPlayerId: item.producerPlayerId,
              producedTurn: item.producedTurn,
              originPlanetId: item.originPlanetId,
              originSite: item.originSite,
              pile: item.pile,
              gameId: processedTurnModel.gameId,
              planetId: batch.planetId,
            })),
          )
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
