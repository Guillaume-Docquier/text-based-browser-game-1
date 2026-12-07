import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq, inArray, sql } from "drizzle-orm"
import { OrderRules } from "shared/domain/orders/orderRules.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { BUILDING_DEFINITIONS } from "shared/domain/world/buildings/buildingDefinitions.ts"
import type { TurnState } from "shared/turn-resolution/TurnState.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { OrdersRepository } from "#lib/db/orders.repository.ts"
import { readOrderWorld } from "#lib/db/orderWorld.repository.ts"
import { buildingsTable, playersTable } from "#lib/db/schema.ts"
import type { TurnForProcessing } from "./turns.repository.ts"

export async function readClosedTurn({ gameId, turn }: TurnForProcessing, tx: Transaction): Promise<TurnState> {
  const orders = await new OrdersRepository(tx).read({ gameId, turn })
  const world = await readOrderWorld(tx, gameId)
  const players = await tx
    .select({ id: playersTable.playerId, balance: sql<string | null>`${playersTable.creditBalance}::text` })
    .from(playersTable)
    .where(eq(playersTable.gameId, gameId))
    .orderBy(playersTable.playerId)
  const mineTypes = Object.values(BuildingType).filter((type) => BUILDING_DEFINITIONS[type].extractsMetal)
  const mines = await tx
    .select({ planetId: buildingsTable.planetId, site: buildingsTable.site, output: buildingsTable.mineOutput })
    .from(buildingsTable)
    .where(and(eq(buildingsTable.gameId, gameId), inArray(buildingsTable.type, mineTypes)))
    .orderBy(buildingsTable.id)
  const ships = new Map(world.ships.map((ship) => [ship.id, ship]))
  const manifests = Map.groupBy(world.items, (item) => (item.location.kind === "cargo" ? item.location.shipId : undefined))
  const shipMoves: Array<TurnState["shipMoves"][number]> = world.ships.flatMap((ship) =>
    ship.trip === null
      ? []
      : [
          {
            ...ship.trip,
            playerId: ship.ownerPlayerId,
            shipId: ship.id,
            cargoIds: (manifests.get(ship.id) ?? []).map((item) => item.id),
          },
        ],
  )
  const constructionOrders: Array<TurnState["constructionOrders"][number]> = []
  const shipbuildOrders: Array<TurnState["shipbuildOrders"][number]> = []
  const claims: Array<TurnState["claims"][number]> = []
  const byPlayer = Map.groupBy(orders, (order) => order.playerId)
  for (const { id: playerId, balance } of players) {
    Assert.isTrue(balance !== null)
    const rules = new OrderRules({ gameId, turn, playerId, balance, ...world })
    for (const { payload } of byPlayer.get(playerId) ?? []) {
      if (payload.type === "load" || payload.type === "unload" || payload.type === "release" || payload.type === "refining") {
        continue
      }
      const preview = rules.evaluate(payload)
      Assert.isSuccess(preview)
      const { effects, reservations } = preview.value
      switch (payload.type) {
        case "movement": {
          const departure = effects.find((effect) => effect.type === "depart")
          Assert.isDefined(departure)
          shipMoves.push({
            playerId,
            shipId: payload.shipId,
            route: departure.route,
            completedTurns: 0,
            cargoIds: (manifests.get(payload.shipId) ?? []).map((item) => item.id),
          })
          break
        }
        case "colonization": {
          const settlement = effects.find((effect) => effect.type === "settlePlanet")
          const ship = ships.get(payload.shipId)
          Assert.isDefined(settlement)
          Assert.isDefined(ship)
          claims.push({ ship, shipId: ship.id, planetId: settlement.planetId, playerId })
          break
        }
        case "construction": {
          const placement = effects.find((effect) => effect.type === "placeBuilding")
          Assert.isDefined(placement)
          constructionOrders.push({
            playerId,
            planetId: placement.planetId,
            site: placement.site,
            type: payload.buildingType,
            cost: reservations.cost,
          })
          break
        }
        case "shipbuilding": {
          const launch = effects.find((effect) => effect.type === "launchShip")
          Assert.isDefined(launch)
          shipbuildOrders.push({
            playerId,
            planetId: launch.planetId,
            yardId: payload.buildingId,
            type: launch.shipType,
            cost: reservations.cost,
          })
          break
        }
      }
    }
  }
  return {
    gameId,
    turn,
    players,
    planets: world.planets,
    buildings: world.buildings,
    mines: mines.map((mine) => ({ ...mine, output: mine.output ?? "owner" })),
    claims,
    shipMoves,
    constructionOrders,
    shipbuildOrders,
    logistics: { ships: world.ships, buildings: world.buildings, items: world.items, orders },
  }
}
