import { type Branded, Assert, branded, type Logger, Result } from "@guillaume-docquier/tools-ts"
import { isNull, and, desc, eq, sql, inArray, or } from "drizzle-orm"
import { availableCredits } from "shared/domain/games/credits.ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BuildingType, type Building, type BuildingId } from "shared/domain/world/buildings/Building.ts"
import type { ConstructionOrder } from "shared/domain/world/buildings/ConstructionOrder.ts"
import type { Refinement, RefiningItem } from "shared/domain/world/buildings/RefineOrder.ts"
import type { ShipbuildOrder } from "shared/domain/world/buildings/ShipbuildOrder.ts"
import { swarmProgress } from "shared/domain/world/dysonSwarm.ts"
import { finalStandings } from "shared/domain/world/finalStandings.ts"
import { Pile, type Item, type ItemId } from "shared/domain/world/Item.ts"
import type { Planet } from "shared/domain/world/planets/Planet.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { productionPoints } from "shared/domain/world/productionPoints.ts"
import { refiningPoints } from "shared/domain/world/refiningPoints.ts"
import type { ReleaseSelection, ReleaseItem } from "shared/domain/world/ReleaseOrder.ts"
import type { ClaimOrder } from "shared/domain/world/ships/ClaimOrder.ts"
import type { LoadShip, LoadOrder } from "shared/domain/world/ships/LoadOrder.ts"
import { inspectShip, type Ship, type ShipId, type ShipProfile } from "shared/domain/world/ships/Ship.ts"
import type { BodyRef, TravelBody, TravelRoute } from "shared/domain/world/ships/travel.ts"
import type { UnloadOrder, UnloadShip } from "shared/domain/world/ships/UnloadOrder.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import type { Star } from "shared/domain/world/stars/Star.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { transportPoints, ZERO_POINTS } from "shared/domain/world/transportPoints.ts"
import { canSeeShip, inCurrentVision, scanSources } from "shared/domain/world/vision.ts"
import { GetPlayerViewError, GetPlayerViewRollbackError } from "#api/gameplay/getPlayerView.error.ts"
import type { PlayerView } from "#api/gameplay/PlayerView.ts"
import { UpdateReadinessError, UpdateReadinessRollbackError } from "#api/gameplay/updateReadiness.error.ts"
import type { Clock } from "#lib/Clock.ts"
import { CargoRepository, projectItem } from "#lib/db/cargo.repository.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { planetFacts, PlanetObservationsRepository } from "#lib/db/planetObservations.repository.ts"
import { PostgresRepository } from "#lib/db/PostgresRepository.ts"
import { RefineOrdersRepository } from "#lib/db/refineOrders.repository.ts"
import { ReleaseOrdersRepository } from "#lib/db/releaseOrders.repository.ts"
import {
  refineOrdersTable,
  gamesTable,
  buildingsTable,
  itemsTable,
  loadOrdersTable,
  unloadOrdersTable,
  releaseOrdersTable,
  releaseOrderItemsTable,
  claimOrdersTable,
  constructionOrdersTable,
  shipbuildOrdersTable,
  planetObservationsTable,
  planetsTable,
  playersTable,
  moveOrdersTable,
  shipsTable,
  starsTable,
  turnsTable,
  turnsProcessingTable,
} from "#lib/db/schema.ts"
import { GetTurnStateError } from "./getTurnState.error.ts"
import type { TurnState } from "./TurnState.ts"

function shipWithCargo<T extends Pick<Ship, "type">>(ship: T, cargo: Item[]): T & ShipProfile & { cargo: Item[] } {
  return {
    ...ship,
    ...inspectShip(
      ship.type,
      cargo.map((item) => item.mass),
    ),
    cargo,
  }
}

export type OpenPlanningTurn = Branded<"OpenPlanningTurn", Readonly<{ gameId: GameId; turn: number }>>

export type ReadinessForUpdate = Branded<
  "ReadinessForUpdate",
  Readonly<{
    gameId: GameId
    playerId: PlayerId
    turn: number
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
              gameStatus: gamesTable.status,
              finalTurn: gamesTable.finalTurn,
              outcome: gamesTable.outcome,
              swarmTarget: gamesTable.swarmTarget,
            })
            .from(gamesTable)
            .leftJoin(
              turnsTable,
              and(eq(turnsTable.gameId, gamesTable.id), or(isNull(gamesTable.finalTurn), eq(turnsTable.turn, gamesTable.finalTurn))),
            )
            .where(eq(gamesTable.id, gameId))
            .orderBy(desc(turnsTable.turn))
            .limit(1)
          Assert.isTrue(turns.length <= 1)

          const turn = turns[0]
          if (turn === undefined || (turn.turn === null && turn.gameStatus !== GameStatus.ENDED)) {
            throw new GetPlayerViewRollbackError(GetPlayerViewError.TURN_NOT_FOUND)
          }

          const ended = turn.gameStatus === GameStatus.ENDED
          const planningTurn = ended ? null : turn.turn
          const players = await tx
            .select({
              id: playersTable.playerId,
              color: playersTable.color,
            })
            .from(playersTable)
            .where(eq(playersTable.gameId, gameId))
          const player = players.find(({ id }) => id === playerId)
          Assert.isDefined(player)
          const opponents = Object.fromEntries(players.filter(({ id }) => id !== playerId).map((opponent) => [opponent.id, opponent]))

          const { stars, planets, ships, buildingsByPlanet } = await new PlanetObservationsRepository(tx).readWorld(gameId)
          const sources = scanSources(playerId, planets, ships)
          const memory = await tx
            .select()
            .from(planetObservationsTable)
            .where(and(eq(planetObservationsTable.gameId, gameId), eq(planetObservationsTable.playerId, playerId)))
          const remembered = new Map(memory.map((row) => [row.planetId, row]))
          const buildings: Building[] = []
          const visiblePlanets = planets.map((planet): PlayerView["galaxy"]["systems"][number]["planets"][number] & { starId: StarId } => {
            const { id, starId, x, y, name, coordinates } = planet
            const identity = { id, starId, x, y, name, coordinates }
            if (inCurrentVision(planet, sources)) {
              buildings.push(...(buildingsByPlanet.get(id) ?? []))
              return { ...identity, ...planetFacts(planet), observation: "current", observedTurn: turn.turn }
            }
            const prior = remembered.get(id)
            if (prior !== undefined) {
              buildings.push(...prior.buildings)
              return { ...identity, ...prior.facts, observation: "remembered", observedTurn: prior.observedTurn }
            }
            return {
              ...identity,
              observation: "unknown",
              observedTurn: null,
              ownerPlayerId: null,
              biome: null,
              size: null,
              area: null,
              metalProduction: null,
              remainingMetalDeposit: null,
            }
          })
          const {
            orders: constructionOrders,
            shipbuilds: shipbuildOrders,
            moves,
            available,
            balance,
          } = await this.getOrderBudget({ gameId, turn: planningTurn, playerId }, tx)
          const visibleShips = ships.filter((ship) => canSeeShip(ship, sources))
          const cargoRepo = new CargoRepository(tx)
          const cargo = await cargoRepo.cargo(
            gameId,
            visibleShips.map((ship) => ship.id),
          )
          const byShip = new Map(moves.map((move) => [move.shipId, { id: move.id, route: move.route }]))
          const stockpiles = await this.getStockpiles(
            gameId,
            visiblePlanets.filter((p) => p.observation === "current" && p.ownerPlayerId !== null).map((p) => p.id),
            tx,
          )
          const finalTurn = turn.finalTurn
          const counted =
            finalTurn === null
              ? stockpiles.sun.dropOff
              : stockpiles.sun.dropOff.filter((item) => item.delivery !== undefined && item.delivery.turn <= finalTurn)
          const production = productionPoints(counted)
          const refining = refiningPoints(counted)
          const transport = transportPoints(counted)
          const scores = new Map(
            players.map(({ id }) => [
              id,
              { production: production.get(id) ?? 0, transport: transport.get(id) ?? ZERO_POINTS, refining: refining.get(id) ?? 0 },
            ]),
          )
          Assert.isTrue(turn.swarmTarget !== null)
          return {
            ending: ended ? { outcome: turn.outcome, turn: turn.finalTurn } : null,
            scores: Object.fromEntries(scores),
            standings: ended && turn.outcome === "SUCCESS" ? finalStandings(scores) : null,
            swarm: { progress: swarmProgress(counted), target: turn.swarmTarget },
            stockpiles,
            mineOutputs: await this.getMineOutputs(gameId, playerId, tx),
            unloadOrders: planningTurn === null ? [] : await cargoRepo.unloads(gameId, planningTurn, playerId),
            loadOrders: planningTurn === null ? [] : await cargoRepo.orders(gameId, planningTurn, playerId),
            refineOrders: planningTurn === null ? [] : await new RefineOrdersRepository(tx).read(gameId, planningTurn, playerId),
            releaseOrders:
              planningTurn === null ? [] : await new ReleaseOrdersRepository(tx).read({ gameId, playerId, turn: planningTurn }),
            claimOrders: planningTurn === null ? [] : await this.getClaimOrders({ gameId, playerId, turn: planningTurn }, tx),
            availableCredits: available,
            ships: visibleShips.map((ship): PlayerView["ships"][number] => ({
              ...shipWithCargo(ship, cargo.get(ship.id) ?? []),
              trip: ship.ownerPlayerId === playerId ? ship.trip : null,
              position: ship.trip === null ? null : ship.position,
              order: byShip.get(ship.id) ?? null,
            })),
            constructionOrders,
            shipbuildOrders,
            buildings,
            player: { ...player, creditBalance: Number(balance), creditBalanceExact: balance },
            opponents,
            galaxy: toGalaxyModel({ stars, planets: visiblePlanets }),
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

  private async getStockpiles(gameId: GameId, visibleColonies: PlanetId[], tx: Transaction): Promise<PlayerView["stockpiles"]> {
    const byColony = new Map(visibleColonies.map((planetId) => [planetId, { planetId, dropOff: [] as Item[], pickup: [] as Item[] }]))
    const sun: PlayerView["stockpiles"]["sun"] = { dropOff: [] }
    const t = itemsTable
    const rows = await tx
      .select()
      .from(t)
      .where(and(eq(t.gameId, gameId), or(eq(t.starId, SUN_ID), inArray(t.planetId, visibleColonies))))
      .orderBy(t.id)
    const histories = await new CargoRepository(tx).histories(
      gameId,
      rows.map((row) => row.id),
    )
    for (const row of rows) {
      const item = projectItem(row, histories.get(row.id) ?? [])
      if (row.planetId === null) {
        sun.dropOff.push(item)
      } else {
        const colony = byColony.get(row.planetId)
        Assert.isDefined(colony)
        const pile = row.pile === Pile.DROP_OFF ? colony.dropOff : colony.pickup
        pile.push(item)
      }
    }
    return { colonies: Array.from(byColony.values()), sun }
  }

  private async getMineOutputs(gameId: GameId, playerId: PlayerId, tx: Transaction): Promise<PlayerView["mineOutputs"]> {
    const t = buildingsTable
    const rows = await tx
      .select({ mineId: t.id, pile: t.mineOutput })
      .from(t)
      .innerJoin(planetsTable, and(eq(t.gameId, planetsTable.gameId), eq(t.planetId, planetsTable.id)))
      .where(and(eq(t.gameId, gameId), eq(t.type, BuildingType.MINE), eq(planetsTable.ownerPlayerId, playerId)))
      .orderBy(t.id)
    return rows.map(({ mineId, pile }) => ({ mineId, pile: pile ?? Pile.DROP_OFF }))
  }

  public async setMineOutput(
    { gameId }: OpenPlanningTurn,
    playerId: PlayerId,
    mineId: BuildingId,
    pile: Pile,
    tx: Transaction,
  ): Promise<boolean> {
    const t = buildingsTable
    const owned = tx
      .select({ id: planetsTable.id })
      .from(planetsTable)
      .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.ownerPlayerId, playerId)))
    const changed = await tx
      .update(t)
      .set({ mineOutput: pile })
      .where(and(eq(t.gameId, gameId), eq(t.id, mineId), eq(t.type, BuildingType.MINE), inArray(t.planetId, owned)))
      .returning({ id: t.id })
    return changed.length === 1
  }

  public async getTurnState({ gameId }: { gameId: GameId }): Promise<Result<TurnState, GetTurnStateError>> {
    const latestTurn = this.db
      .select({
        gameId: gamesTable.id,
        turn: turnsTable.turn,
        gameStatus: sql<GameStatus>`${gamesTable.status}`.as("game_status"),
        turnStatus: turnsTable.status,
        turnEndsAt: turnsTable.endsAt,
      })
      .from(gamesTable)
      .leftJoin(
        turnsTable,
        and(eq(turnsTable.gameId, gamesTable.id), or(isNull(gamesTable.finalTurn), eq(turnsTable.turn, gamesTable.finalTurn))),
      )
      .where(eq(gamesTable.id, gameId))
      .orderBy(desc(turnsTable.turn))
      .limit(1)
      .as("latest_turn")
    const rows = await Result.tryCatch(
      this.db
        .select({
          turn: latestTurn.turn,
          turnStatus: latestTurn.turnStatus,
          gameStatus: latestTurn.gameStatus,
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
    if (current === undefined || (current.turnStatus === null && current.gameStatus !== GameStatus.ENDED)) {
      return Result.Failure(GetTurnStateError.TURN_NOT_FOUND)
    }

    const status = current.gameStatus === GameStatus.ENDED ? TurnStatus.COMPLETED : current.turnStatus
    Assert.isTrue(status !== null)
    return Result.Success({
      turn: current.turn,
      turnStatus: status,
      turnEndsAt: current.turnEndsAt,
      readinessByPlayerId: Object.fromEntries(
        rows.value.map(({ playerId, isReady }) => [playerId, current.gameStatus !== GameStatus.ENDED && isReady]),
      ),
    })
  }

  public async getReadinessForUpdate(
    { gameId, turn, playerId }: { gameId: GameId; turn: number; playerId: PlayerId },
    tx: Transaction,
  ): Promise<ReadinessForUpdate> {
    if ((await this.lockOpenTurn({ gameId, turn }, tx)) === undefined) {
      throw new UpdateReadinessRollbackError(UpdateReadinessError.TURN_NOT_OPEN)
    }

    const players = await tx
      .select({ id: playersTable.playerId, isReady: playersTable.isReady })
      .from(playersTable)
      .where(eq(playersTable.gameId, gameId))
    Assert.isTrue(players.some((player) => player.id === playerId))

    return branded({ gameId, turn, playerId, players })
  }

  public async lockOpenTurn({ gameId, turn }: { gameId: GameId; turn: number }, tx: Transaction): Promise<OpenPlanningTurn | undefined> {
    const [locked] = await tx
      .select({ endsAt: turnsTable.endsAt })
      .from(turnsTable)
      .where(
        and(
          eq(turnsTable.gameId, gameId),
          eq(turnsTable.turn, turn),
          eq(turnsTable.status, TurnStatus.COLLECTING_ACTIONS),
          inArray(
            turnsTable.gameId,
            tx.select({ id: gamesTable.id }).from(gamesTable).where(eq(gamesTable.status, GameStatus.IN_PROGRESS)),
          ),
        ),
      )
      .for("no key update")
    return locked !== undefined && this.clock.now() < locked.endsAt ? branded({ gameId, turn }) : undefined
  }

  private async getShipbuildOrders(
    { gameId, turn, playerId }: { gameId: GameId; turn: number; playerId: PlayerId },
    tx: Transaction,
  ): Promise<ShipbuildOrder[]> {
    const t = shipbuildOrdersTable
    return await tx
      .select({ id: t.id, yardId: t.yardId, planetId: buildingsTable.planetId, type: t.type, cost: t.cost })
      .from(t)
      .innerJoin(buildingsTable, and(eq(t.gameId, buildingsTable.gameId), eq(t.yardId, buildingsTable.id)))
      .where(and(eq(t.gameId, gameId), eq(t.turn, turn), eq(t.playerId, playerId)))
      .orderBy(t.yardId)
  }

  public async getShipbuildInputs(
    context: OpenPlanningTurn,
    playerId: PlayerId,
    yardId: BuildingId,
    tx: Transaction,
  ): Promise<{ yard: BuildingId | undefined; orders: ShipbuildOrder[]; available: string }> {
    const [yard] = await tx
      .select({ id: buildingsTable.id })
      .from(buildingsTable)
      .innerJoin(planetsTable, and(eq(buildingsTable.gameId, planetsTable.gameId), eq(buildingsTable.planetId, planetsTable.id)))
      .where(
        and(
          eq(buildingsTable.gameId, context.gameId),
          eq(buildingsTable.id, yardId),
          eq(buildingsTable.type, BuildingType.SHIPYARD),
          eq(planetsTable.ownerPlayerId, playerId),
        ),
      )
    const { shipbuilds, available } = await this.getOrderBudget({ ...context, playerId }, tx)
    return { yard: yard?.id, orders: shipbuilds, available }
  }
  public async submitShipbuild(
    context: OpenPlanningTurn,
    order: Omit<typeof shipbuildOrdersTable.$inferInsert, "id" | "gameId" | "turn">,
    tx: Transaction,
  ): Promise<void> {
    await tx.insert(shipbuildOrdersTable).values({ ...context, ...order })
  }
  public async cancelShipbuild(
    context: OpenPlanningTurn,
    { playerId, orderId }: { playerId: PlayerId; orderId: string },
    tx: Transaction,
  ): Promise<boolean> {
    const t = shipbuildOrdersTable
    const rows = await tx
      .delete(t)
      .where(and(eq(t.gameId, context.gameId), eq(t.turn, context.turn), eq(t.playerId, playerId), eq(t.id, orderId)))
      .returning({ id: t.id })
    return rows.length === 1
  }

  private async getConstructionOrders(
    { gameId, turn, playerId }: { gameId: GameId; turn: number; playerId: PlayerId },
    tx: Transaction,
  ): Promise<ConstructionOrder[]> {
    return await tx
      .select({
        id: constructionOrdersTable.id,
        planetId: constructionOrdersTable.planetId,
        type: constructionOrdersTable.type,
        site: constructionOrdersTable.site,
        cost: constructionOrdersTable.cost,
      })
      .from(constructionOrdersTable)
      .where(
        and(
          eq(constructionOrdersTable.gameId, gameId),
          eq(constructionOrdersTable.turn, turn),
          eq(constructionOrdersTable.playerId, playerId),
        ),
      )
      .orderBy(constructionOrdersTable.id)
  }

  public async getConstructionInputs(
    target: { gameId: GameId; turn: number; playerId: PlayerId; planetId: PlanetId },
    tx: Transaction,
  ): Promise<{
    planet: Pick<Planet, "id" | "ownerPlayerId" | "area"> | undefined
    buildings: Array<Pick<Building, "type" | "site" | "planetId">>
    orders: ConstructionOrder[]
    available: string
  }> {
    const [planet] = await tx
      .select({ id: planetsTable.id, ownerPlayerId: planetsTable.ownerPlayerId, area: planetsTable.area })
      .from(planetsTable)
      .where(and(eq(planetsTable.gameId, target.gameId), eq(planetsTable.id, target.planetId)))
    const buildings = await tx
      .select({ type: buildingsTable.type, site: buildingsTable.site, planetId: buildingsTable.planetId })
      .from(buildingsTable)
      .where(and(eq(buildingsTable.gameId, target.gameId), eq(buildingsTable.planetId, target.planetId)))
    const { orders, available } = await this.getOrderBudget(target, tx)
    return { planet, buildings, orders, available }
  }

  private async getOrderBudget(
    target: { gameId: GameId; turn: number | null; playerId: PlayerId },
    tx: Transaction,
  ): Promise<{
    orders: ConstructionOrder[]
    balance: string
    shipbuilds: ShipbuildOrder[]
    moves: Array<typeof moveOrdersTable.$inferSelect>
    available: string
  }> {
    const [player] = await tx
      .select({ balance: sql<string | null>`${playersTable.creditBalance}::text` })
      .from(playersTable)
      .where(and(eq(playersTable.gameId, target.gameId), eq(playersTable.playerId, target.playerId)))
    Assert.isDefined(player)
    Assert.isTrue(player.balance !== null)
    if (target.turn === null) {
      return { orders: [], shipbuilds: [], moves: [], balance: player.balance, available: player.balance }
    }
    const planning = { ...target, turn: target.turn }
    const orders = await this.getConstructionOrders(planning, tx)
    const moves = await this.getMoveOrders(planning, tx)
    const shipbuilds = await this.getShipbuildOrders(planning, tx)
    return {
      orders,
      balance: player.balance,
      shipbuilds,
      moves,
      available: availableCredits(player.balance, [...orders, ...shipbuilds, ...moves.map((move) => move.route)]),
    }
  }

  private async getMoveOrders(
    target: { gameId: GameId; turn: number; playerId: PlayerId },
    tx: Transaction,
  ): Promise<Array<typeof moveOrdersTable.$inferSelect>> {
    return await tx
      .select()
      .from(moveOrdersTable)
      .where(
        and(
          eq(moveOrdersTable.gameId, target.gameId),
          eq(moveOrdersTable.turn, target.turn),
          eq(moveOrdersTable.playerId, target.playerId),
        ),
      )
      .orderBy(moveOrdersTable.id)
  }

  public async getTravelBody(gameId: GameId, ref: BodyRef, tx: Transaction): Promise<TravelBody | undefined> {
    if (ref.kind === "star") {
      const [star] = await tx
        .select({ id: starsTable.id, name: starsTable.name, coordinates: starsTable.coordinates, x: starsTable.x, y: starsTable.y })
        .from(starsTable)
        .where(and(eq(starsTable.gameId, gameId), eq(starsTable.id, branded<StarId>(ref.id))))
      return star === undefined ? undefined : { ...star, kind: "star" }
    }
    const [planet] = await tx
      .select({ id: planetsTable.id, name: planetsTable.name, coordinates: planetsTable.coordinates, x: planetsTable.x, y: planetsTable.y })
      .from(planetsTable)
      .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.id, branded<PlanetId>(ref.id))))
    return planet === undefined ? undefined : { ...planet, kind: "planet" }
  }

  public async getRefineInputs(
    context: OpenPlanningTurn,
    selection: Refinement,
    tx: Transaction,
  ): Promise<{
    owner: PlayerId | null | undefined
    items: Map<ItemId, RefiningItem>
    committed: Set<ItemId>
    refinery: Building | undefined
    busy: boolean
  }> {
    const inputs = await this.getReleaseInputs(context, selection, tx)
    const [refinery] = await tx
      .select()
      .from(buildingsTable)
      .where(and(eq(buildingsTable.gameId, context.gameId), eq(buildingsTable.id, selection.refineryId)))
    const [existing] = await tx
      .select({ id: refineOrdersTable.id })
      .from(refineOrdersTable)
      .where(
        and(
          eq(refineOrdersTable.gameId, context.gameId),
          eq(refineOrdersTable.turn, context.turn),
          eq(refineOrdersTable.refineryId, selection.refineryId),
        ),
      )
    return { ...inputs, refinery, busy: existing !== undefined }
  }
  public async submitRefine(context: OpenPlanningTurn, order: Refinement, tx: Transaction): Promise<void> {
    await tx.insert(refineOrdersTable).values({ ...context, ...order, itemIds: order.itemIds.toSorted() })
  }
  public async cancelRefine(context: OpenPlanningTurn, playerId: PlayerId, orderId: string, tx: Transaction): Promise<boolean> {
    const t = refineOrdersTable
    return (
      (
        await tx
          .delete(t)
          .where(and(eq(t.gameId, context.gameId), eq(t.turn, context.turn), eq(t.playerId, playerId), eq(t.id, orderId)))
          .returning({ id: t.id })
      ).length === 1
    )
  }
  public async getReleaseInputs(
    context: OpenPlanningTurn,
    selection: ReleaseSelection,
    tx: Transaction,
  ): Promise<{ owner: PlayerId | null | undefined; items: Map<ItemId, RefiningItem>; committed: Set<ItemId> }> {
    const [planet] = await tx
      .select({ owner: planetsTable.ownerPlayerId })
      .from(planetsTable)
      .where(and(eq(planetsTable.gameId, context.gameId), eq(planetsTable.id, selection.planetId)))
    const t = itemsTable
    const items = await tx
      .select({ id: t.id, type: t.type, producedTurn: t.producedTurn, pile: t.pile, planetId: t.planetId })
      .from(t)
      .where(and(eq(t.gameId, context.gameId), eq(t.planetId, selection.planetId), inArray(t.id, selection.itemIds)))
    const l = releaseOrderItemsTable
    const loads = await new CargoRepository(tx).orders(context.gameId, context.turn, selection.playerId)
    const refining = await new RefineOrdersRepository(tx).read(context.gameId, context.turn, selection.playerId)
    const commitments = await tx
      .select({ id: l.itemId })
      .from(l)
      .where(and(eq(l.gameId, context.gameId), eq(l.turn, context.turn), inArray(l.itemId, selection.itemIds)))
    return {
      owner: planet?.owner,
      items: new Map(items.map((item) => [item.id, item])),
      committed: new Set([
        ...refining.flatMap((o) => o.itemIds),
        ...commitments.map((item) => item.id),
        ...loads.flatMap((load) => load.items.map((i) => i.id)),
      ]),
    }
  }
  public async getLoadInputs(
    context: OpenPlanningTurn,
    selection: ReleaseSelection,
    shipId: ShipId,
    tx: Transaction,
  ): Promise<{
    owner: PlayerId | null | undefined
    items: Map<ItemId, ReleaseItem>
    committed: Set<ItemId>
    ship: LoadShip | undefined
    reserved: boolean
  }> {
    const { gameId, turn } = context
    const cargo = new CargoRepository(tx)
    const inputs = await this.getReleaseInputs(context, selection, tx)
    const [ship] = await cargo.ships(gameId, [shipId])
    const target = { gameId, turn, playerId: selection.playerId }
    return { ...inputs, ship, reserved: await this.hasShipAction(target, shipId, tx) }
  }
  private async hasShipAction(
    target: { gameId: GameId; turn: number; playerId: PlayerId },
    shipId: ShipId,
    tx: Transaction,
  ): Promise<boolean> {
    const { gameId, turn, playerId } = target,
      cargo = new CargoRepository(tx)
    const actions = [
      ...(await this.getMoveOrders(target, tx)),
      ...(await this.getClaimOrders(target, tx)),
      ...(await cargo.orders(gameId, turn, playerId)),
      ...(await cargo.unloads(gameId, turn, playerId)),
    ]
    return actions.some((action) => action.shipId === shipId)
  }
  public async getUnloadInputs(
    context: OpenPlanningTurn,
    playerId: PlayerId,
    shipId: ShipId,
    destination: BodyRef,
    tx: Transaction,
  ): Promise<{ ship: UnloadShip | undefined; owner: PlayerId | null | undefined; reserved: boolean }> {
    const [ship] = await new CargoRepository(tx).ships(context.gameId, [shipId])
    const [planet] =
      destination.kind === "planet"
        ? await tx
            .select({ owner: planetsTable.ownerPlayerId })
            .from(planetsTable)
            .where(and(eq(planetsTable.gameId, context.gameId), eq(planetsTable.id, branded<PlanetId>(destination.id))))
        : []
    return { ship, owner: planet?.owner, reserved: await this.hasShipAction({ ...context, playerId }, shipId, tx) }
  }
  public async submitUnload(
    context: OpenPlanningTurn,
    order: Omit<UnloadOrder, "id"> & { playerId: PlayerId },
    tx: Transaction,
  ): Promise<void> {
    const { destination, itemIds, ...fields } = order
    await tx.insert(unloadOrdersTable).values({
      ...context,
      ...fields,
      itemIds: itemIds.toSorted(),
      planetId: destination.kind === "planet" ? branded<PlanetId>(destination.id) : null,
      starId: destination.kind === "star" ? branded<StarId>(destination.id) : null,
    })
  }
  public async cancelUnload(context: OpenPlanningTurn, playerId: PlayerId, orderId: string, tx: Transaction): Promise<boolean> {
    const t = unloadOrdersTable
    return (
      (
        await tx
          .delete(t)
          .where(and(eq(t.gameId, context.gameId), eq(t.turn, context.turn), eq(t.playerId, playerId), eq(t.id, orderId)))
          .returning({ id: t.id })
      ).length === 1
    )
  }
  public async submitLoad(
    context: OpenPlanningTurn,
    order: Omit<LoadOrder, "id"> & { playerId: PlayerId },
    tx: Transaction,
  ): Promise<void> {
    await tx.insert(loadOrdersTable).values({ ...context, ...order })
  }
  public async cancelLoad(context: OpenPlanningTurn, playerId: PlayerId, orderId: string, tx: Transaction): Promise<boolean> {
    const t = loadOrdersTable
    const removed = await tx
      .delete(t)
      .where(and(eq(t.gameId, context.gameId), eq(t.turn, context.turn), eq(t.playerId, playerId), eq(t.id, orderId)))
      .returning({ id: t.id })
    return removed.length === 1
  }
  public async submitRelease(context: OpenPlanningTurn, selection: ReleaseSelection, tx: Transaction): Promise<void> {
    const { itemIds, ...header } = selection
    const [order] = await tx
      .insert(releaseOrdersTable)
      .values({ ...context, ...header })
      .returning({ id: releaseOrdersTable.id })
    Assert.isDefined(order)
    await tx.insert(releaseOrderItemsTable).values(itemIds.map((itemId) => ({ ...context, orderId: order.id, itemId })))
  }
  public async cancelRelease(context: OpenPlanningTurn, playerId: PlayerId, orderId: string, tx: Transaction): Promise<boolean> {
    const t = releaseOrdersTable
    const removed = await tx
      .delete(t)
      .where(and(eq(t.gameId, context.gameId), eq(t.turn, context.turn), eq(t.playerId, playerId), eq(t.id, orderId)))
      .returning({ id: t.id })
    return removed.length === 1
  }

  private async getClaimOrders(target: { gameId: GameId; turn: number; playerId: PlayerId }, tx: Transaction): Promise<ClaimOrder[]> {
    const t = claimOrdersTable
    return await tx
      .select({ id: t.id, shipId: t.shipId, planetId: t.planetId })
      .from(t)
      .where(and(eq(t.gameId, target.gameId), eq(t.turn, target.turn), eq(t.playerId, target.playerId)))
      .orderBy(t.shipId)
  }

  public async getClaimInputs(
    context: OpenPlanningTurn,
    playerId: PlayerId,
    shipId: ShipId,
    planetId: PlanetId,
    tx: Transaction,
  ): Promise<{
    ship: Pick<Ship, "type" | "ownerPlayerId" | "planetId"> | undefined
    planet: Pick<Planet, "id" | "ownerPlayerId"> | undefined
    reserved: boolean
  }> {
    const [ship] = await tx
      .select({ type: shipsTable.type, ownerPlayerId: shipsTable.ownerPlayerId, planetId: shipsTable.planetId })
      .from(shipsTable)
      .where(and(eq(shipsTable.gameId, context.gameId), eq(shipsTable.id, shipId), eq(shipsTable.ownerPlayerId, playerId)))
    const [planet] = await tx
      .select({ id: planetsTable.id, ownerPlayerId: planetsTable.ownerPlayerId })
      .from(planetsTable)
      .where(and(eq(planetsTable.gameId, context.gameId), eq(planetsTable.id, planetId)))
    const cargo = new CargoRepository(tx)
    const loads = [
      ...(await cargo.orders(context.gameId, context.turn, playerId)),
      ...(await cargo.unloads(context.gameId, context.turn, playerId)),
    ]
    const claims = await this.getClaimOrders({ ...context, playerId }, tx)
    const moves = await this.getMoveOrders({ ...context, playerId }, tx)
    return {
      ship,
      planet,
      reserved:
        loads.some((l) => l.shipId === shipId) ||
        claims.some((c) => c.planetId === planetId || c.shipId === shipId) ||
        moves.some((m) => m.shipId === shipId),
    }
  }

  public async submitClaim(
    context: OpenPlanningTurn,
    playerId: PlayerId,
    shipId: ShipId,
    planetId: PlanetId,
    tx: Transaction,
  ): Promise<void> {
    await tx.insert(claimOrdersTable).values({ ...context, playerId, shipId, planetId })
  }

  public async cancelClaim(context: OpenPlanningTurn, playerId: PlayerId, orderId: string, tx: Transaction): Promise<boolean> {
    const t = claimOrdersTable
    const removed = await tx
      .delete(t)
      .where(and(eq(t.gameId, context.gameId), eq(t.turn, context.turn), eq(t.id, orderId), eq(t.playerId, playerId)))
      .returning({ id: t.id })
    return removed.length === 1
  }

  public async getMoveInputs(
    context: OpenPlanningTurn,
    playerId: PlayerId,
    shipId: ShipId,
    tx: Transaction,
  ): Promise<{
    ship: (typeof shipsTable.$inferSelect & ShipProfile & { cargo: Item[] }) | undefined
    origin: TravelBody | undefined
    availableCredits: string
    reserved: boolean
  }> {
    const [ship] = await tx
      .select()
      .from(shipsTable)
      .where(and(eq(shipsTable.gameId, context.gameId), eq(shipsTable.ownerPlayerId, playerId), eq(shipsTable.id, shipId)))
    const { available, moves } = await this.getOrderBudget({ ...context, playerId }, tx)
    const cargo = new CargoRepository(tx)
    const loads = [
      ...(await cargo.orders(context.gameId, context.turn, playerId)),
      ...(await cargo.unloads(context.gameId, context.turn, playerId)),
    ]
    const claims = await this.getClaimOrders({ ...context, playerId }, tx)
    let origin: TravelBody | undefined
    if (ship !== undefined && ship.trip === null) {
      if (ship.planetId !== null) {
        origin = await this.getTravelBody(context.gameId, { kind: "planet", id: ship.planetId }, tx)
      } else if (ship.starId !== null) {
        origin = await this.getTravelBody(context.gameId, { kind: "star", id: ship.starId }, tx)
      }
    }
    return {
      ship:
        ship === undefined
          ? undefined
          : shipWithCargo(ship, (await new CargoRepository(tx).cargo(context.gameId, [shipId])).get(shipId) ?? []),
      origin,
      availableCredits: available,
      reserved:
        loads.some((l) => l.shipId === shipId) || moves.some((move) => move.shipId === shipId) || claims.some((c) => c.shipId === shipId),
    }
  }

  public async submitMove(
    context: OpenPlanningTurn,
    playerId: PlayerId,
    shipId: ShipId,
    route: TravelRoute,
    tx: Transaction,
  ): Promise<void> {
    await tx.insert(moveOrdersTable).values({ ...context, playerId, shipId, route })
  }
  public async cancelMove(context: OpenPlanningTurn, playerId: PlayerId, orderId: string, tx: Transaction): Promise<boolean> {
    const removed = await tx
      .delete(moveOrdersTable)
      .where(
        and(
          eq(moveOrdersTable.gameId, context.gameId),
          eq(moveOrdersTable.turn, context.turn),
          eq(moveOrdersTable.playerId, playerId),
          eq(moveOrdersTable.id, orderId),
        ),
      )
      .returning({ id: moveOrdersTable.id })
    return removed.length === 1
  }

  public async submitConstruction(
    context: OpenPlanningTurn,
    order: Omit<typeof constructionOrdersTable.$inferInsert, "id" | "gameId" | "turn">,
    tx: Transaction,
  ): Promise<void> {
    await tx.insert(constructionOrdersTable).values({ ...context, ...order })
  }

  public async cancelConstruction(
    { gameId, turn }: OpenPlanningTurn,
    { playerId, orderId }: { playerId: PlayerId; orderId: ConstructionOrder["id"] },
    tx: Transaction,
  ): Promise<boolean> {
    const removed = await tx
      .delete(constructionOrdersTable)
      .where(
        and(
          eq(constructionOrdersTable.gameId, gameId),
          eq(constructionOrdersTable.turn, turn),
          eq(constructionOrdersTable.playerId, playerId),
          eq(constructionOrdersTable.id, orderId),
        ),
      )
      .returning({ id: constructionOrdersTable.id })
    return removed.length === 1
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
  planets: ReadonlyArray<PlayerView["galaxy"]["systems"][number]["planets"][number] & { starId: StarId }>
}): PlayerView["galaxy"] {
  const planetsByStarId = Map.groupBy(planets, (planet) => planet.starId)
  const systems = stars.map((star) => ({
    star: toStarModel(star),
    planets: planetsByStarId.get(star.id) ?? [],
  }))

  return { systems }
}

function toStarModel({ id, name, coordinates, x, y }: typeof starsTable.$inferSelect): Star {
  return { id, name, coordinates, x, y }
}
