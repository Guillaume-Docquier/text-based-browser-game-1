import { type Branded, Assert, branded, type Logger, Result } from "@guillaume-docquier/tools-ts"
import { isNull, ne, and, desc, eq, sql, inArray, or } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import { GameStatus } from "shared/domain/games/GameStatus.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import { BuildingType, type Building, type BuildingId } from "shared/domain/world/buildings/Building.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import type { Star } from "shared/domain/world/stars/Star.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import type { LocatedItem, OutputOwnership } from "shared/domain/world/warehouse.ts"
import { BUILDING_DEFINITIONS } from "shared/game-rules/buildingDefinitions.ts"
import { swarmProgress } from "shared/game-rules/dysonSwarm.ts"
import { finalStandings } from "shared/game-rules/finalStandings.ts"
import type { AcceptedOrder, Order, OrderId } from "shared/game-rules/Order.ts"
import type { OrderFacts } from "shared/game-rules/orderRules.ts"
import { productionPoints } from "shared/game-rules/productionPoints.ts"
import { refiningPoints } from "shared/game-rules/refiningPoints.ts"
import { inspectShip, type ShipProfile } from "shared/game-rules/shipDefinitions.ts"
import { transportPoints, ZERO_POINTS } from "shared/game-rules/transportPoints.ts"
import { canSeeShip, inCurrentVision, scanSources } from "shared/game-rules/vision.ts"
import { GetPlayerViewError, GetPlayerViewRollbackError } from "#api/gameplay/getPlayerView.error.ts"
import type { PlayerView } from "#api/gameplay/PlayerView.ts"
import { UpdateReadinessError, UpdateReadinessRollbackError } from "#api/gameplay/updateReadiness.error.ts"
import type { Clock } from "#lib/Clock.ts"
import { CargoRepository, projectItem } from "#lib/db/cargo.repository.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { OrdersRepository } from "#lib/db/orders.repository.ts"
import { readOrderWorld } from "#lib/db/orderWorld.repository.ts"
import { planetFacts, PlanetObservationsRepository } from "#lib/db/planetObservations.repository.ts"
import { PostgresRepository } from "#lib/db/PostgresRepository.ts"
import {
  gamesTable,
  buildingsTable,
  itemsTable,
  planetObservationsTable,
  planetsTable,
  playersTable,
  type starsTable,
  turnsTable,
  turnsProcessingTable,
} from "#lib/db/schema.ts"
import { GetTurnStateError } from "./getTurnState.error.ts"
import type { PrivatePlanningState } from "./PrivatePlanningState.ts"
import type { TurnState } from "./TurnState.ts"

function shipWithCargo<T extends Pick<Ship, "type">>(ship: T, cargo: LocatedItem[]): T & ShipProfile & { cargo: LocatedItem[] } {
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

const miningBuildingTypes = Object.values(BuildingType).filter((type) => BUILDING_DEFINITIONS[type].extractsMetal)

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
          const players = await tx
            .select({
              id: playersTable.playerId,
              color: playersTable.color,
              balance: sql<string | null>`${playersTable.creditBalance}::text`,
            })
            .from(playersTable)
            .where(eq(playersTable.gameId, gameId))
          const player = players.find(({ id }) => id === playerId)
          Assert.isDefined(player)
          const balance = player.balance
          Assert.isTrue(balance !== null)
          const opponents = Object.fromEntries(players.filter(({ id }) => id !== playerId).map(({ id, color }) => [id, { id, color }]))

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
          const visibleShips = ships.filter((ship) => canSeeShip(ship, sources))
          const cargoRepo = new CargoRepository(tx)
          const cargo = await cargoRepo.cargo(
            gameId,
            visibleShips.map((ship) => ship.id),
          )
          const warehouses = await this.getWarehouses(
            gameId,
            visiblePlanets.filter((p) => p.observation === "current" && p.ownerPlayerId !== null).map((p) => p.id),
            tx,
          )
          const finalTurn = turn.finalTurn
          const counted =
            finalTurn === null
              ? warehouses.sun.items
              : warehouses.sun.items.filter((item) => item.delivery !== undefined && item.delivery.turn <= finalTurn)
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
            warehouses,
            ships: visibleShips.map((ship): PlayerView["ships"][number] => ({
              ...shipWithCargo(ship, cargo.get(ship.id) ?? []),
              trip: ship.ownerPlayerId === playerId ? ship.trip : null,
              position: ship.trip === null ? null : ship.position,
            })),
            buildings,
            player: { id: player.id, color: player.color, creditBalance: Number(balance), creditBalanceExact: balance },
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

  private async getWarehouses(gameId: GameId, visibleColonies: PlanetId[], tx: Transaction): Promise<PlayerView["warehouses"]> {
    const byColony = new Map(visibleColonies.map((planetId) => [planetId, { planetId, items: [] as LocatedItem[] }]))
    const sun: PlayerView["warehouses"]["sun"] = { items: [] }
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
        sun.items.push(item)
      } else {
        const colony = byColony.get(row.planetId)
        Assert.isDefined(colony)
        colony.items.push(item)
      }
    }
    return { colonies: Array.from(byColony.values()), sun }
  }

  private async getMineOutputs(
    gameId: GameId,
    playerId: PlayerId,
    tx: Transaction,
  ): Promise<PrivatePlanningState["settings"]["mineOutputs"]> {
    const t = buildingsTable
    const rows = await tx
      .select({ mineId: t.id, output: t.mineOutput })
      .from(t)
      .innerJoin(planetsTable, and(eq(t.gameId, planetsTable.gameId), eq(t.planetId, planetsTable.id)))
      .where(and(eq(t.gameId, gameId), inArray(t.type, miningBuildingTypes), eq(planetsTable.ownerPlayerId, playerId)))
      .orderBy(t.id)
    return rows.map(({ mineId, output }) => ({ mineId, output: output ?? "owner" }))
  }

  public async setMineOutput(
    { gameId, turn }: OpenPlanningTurn,
    { playerId, mineId, output }: { playerId: PlayerId; mineId: BuildingId; output: OutputOwnership },
    tx: Transaction,
  ): Promise<boolean> {
    const t = buildingsTable
    const owned = tx
      .select({ id: planetsTable.id })
      .from(planetsTable)
      .where(and(eq(planetsTable.gameId, gameId), eq(planetsTable.ownerPlayerId, playerId)))
    const changed = await tx
      .update(t)
      .set({ mineOutput: output })
      .where(and(eq(t.gameId, gameId), eq(t.id, mineId), inArray(t.type, miningBuildingTypes), inArray(t.planetId, owned)))
      .returning({ id: t.id })
    if (changed.length === 1) {
      await this.notifyPlanChanged({ gameId, turn, playerId }, tx)
      return true
    }
    return false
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

  public async getPlanningFacts(context: OpenPlanningTurn, playerId: PlayerId, tx: Transaction): Promise<OrderFacts> {
    const [player] = await tx
      .select({ balance: sql<string | null>`${playersTable.creditBalance}::text` })
      .from(playersTable)
      .where(and(eq(playersTable.gameId, context.gameId), eq(playersTable.playerId, playerId)))
    Assert.isDefined(player)
    Assert.isTrue(player.balance !== null)
    return { ...context, playerId, balance: player.balance, ...(await readOrderWorld(tx, context.gameId, playerId)) }
  }

  public async readPlayerOrders(context: OpenPlanningTurn, playerId: PlayerId, tx: Transaction): Promise<AcceptedOrder[]> {
    return await new OrdersRepository(tx).read({ ...context, playerId })
  }

  public async getPrivatePlanningState(
    scope: Pick<AcceptedOrder, "gameId" | "turn" | "playerId">,
    tx?: Transaction,
  ): Promise<PrivatePlanningState | undefined> {
    if (tx === undefined) {
      return await this.db.transaction(async (inner) => await this.getPrivatePlanningState(scope, inner), {
        isolationLevel: "repeatable read",
      })
    }
    const [active] = await tx
      .select({ turn: turnsTable.turn })
      .from(turnsTable)
      .innerJoin(gamesTable, eq(gamesTable.id, turnsTable.gameId))
      .where(
        and(
          eq(turnsTable.gameId, scope.gameId),
          eq(turnsTable.turn, scope.turn),
          ne(turnsTable.status, TurnStatus.COMPLETED),
          eq(gamesTable.status, GameStatus.IN_PROGRESS),
        ),
      )
    if (active === undefined) {
      return undefined
    }
    return {
      ...scope,
      orders: await new OrdersRepository(tx).read(scope),
      settings: { mineOutputs: await this.getMineOutputs(scope.gameId, scope.playerId, tx) },
    }
  }

  public async submitOrder(
    context: OpenPlanningTurn,
    { playerId, payload }: { playerId: PlayerId; payload: Order },
    tx: Transaction,
  ): Promise<AcceptedOrder> {
    const scope = { ...context, playerId }
    const order = await new OrdersRepository(tx).insert(scope, payload)
    await this.notifyPlanChanged(scope, tx)
    return order
  }

  public async cancelOrder(
    context: OpenPlanningTurn,
    { playerId, orderId }: { playerId: PlayerId; orderId: OrderId },
    tx: Transaction,
  ): Promise<boolean> {
    const scope = { ...context, playerId }
    const removed = await new OrdersRepository(tx).cancel(scope, orderId)
    if (removed) {
      await this.notifyPlanChanged(scope, tx)
    }
    return removed
  }

  private async notifyPlanChanged(scope: Pick<AcceptedOrder, "gameId" | "turn" | "playerId">, tx: Transaction): Promise<void> {
    await tx.execute(sql`select pg_notify('private_planning_changed', ${JSON.stringify(scope)})`)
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
