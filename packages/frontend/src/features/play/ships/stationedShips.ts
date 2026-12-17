import type { Player, Ship } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import type { OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"
import { useOrderDraft } from "../orders/OrderDraftContext.tsx"
import { usePlayGameContext } from "../PlayContext.tsx"
import { destinations, type Destination } from "./destinations.ts"
import { SHIP_PRESENTATION } from "./shipPresentation.ts"

export type Departure = { destination: Destination } & (
  | { state: "draft" }
  | { state: "committed"; order: OrderOfType<typeof OrderType.MOVE_SHIP> }
)
export type ShipTrip = { entry: StationedShip; origin: Destination; destination: Destination }
export type StationedShip = {
  departure?: Departure
  ship: Ship
  name: string
  ownerName: string
  color: string
  own: boolean
}

export type Stations = {
  bodies: ReadonlyMap<string, Destination>
  flights: ShipTrip[]
  departures: ShipTrip[]
  planets: Map<PlanetId, StationedShip[]>
  stars: Map<StarId, StationedShip[]>
}

export function useStations(): Stations {
  const { playerView, gameDetails, committedOrders } = usePlayGameContext()
  const draft = useOrderDraft()?.details
  const bodies = destinations(playerView.galaxy)
  const previews = new Map<string, Departure>()
  if (draft?.type === OrderType.MOVE_SHIP) {
    const destination = bodies.get(BodyRef.id(draft.destination))
    Assert.isDefined(destination)
    previews.set(draft.shipId, { state: "draft", destination })
  }
  for (const order of committedOrders ?? []) {
    if (order.type !== OrderType.MOVE_SHIP) {
      continue
    }
    const destination = bodies.get(BodyRef.id(order.destination))
    Assert.isDefined(destination)
    previews.set(order.shipId, { state: "committed", destination, order })
  }
  return stationedShips(playerView.ships, gameDetails.players, playerView.player.id, bodies, previews)
}

export function stationedShips(
  ships: readonly Ship[],
  players: readonly Player[],
  currentPlayerId: PlayerId,
  bodies: ReadonlyMap<string, Destination> = new Map(),
  previews: ReadonlyMap<string, Departure> = new Map(),
): Stations {
  const planets = new Map<PlanetId, StationedShip[]>()
  const stars = new Map<StarId, StationedShip[]>()
  const flights: ShipTrip[] = []
  const departures: ShipTrip[] = []
  for (const ship of ships) {
    const owner = players.find(({ id }) => id === ship.ownerPlayerId)
    Assert.isDefined(owner)
    const entry: StationedShip = {
      ship,
      name: SHIP_PRESENTATION[ship.type].name,
      ownerName: owner.alias,
      color: PLAYER_COLOR_HEX[owner.color],
      own: owner.id === currentPlayerId,
    }
    if (ship.navigation.type === NavigationStateType.IN_TRANSIT) {
      const origin = bodies.get(BodyRef.id(ship.navigation.origin))
      const destination = bodies.get(BodyRef.id(ship.navigation.destination))
      Assert.isDefined(origin)
      Assert.isDefined(destination)
      flights.push({ entry, origin, destination })
      continue
    }
    const { at } = ship.navigation
    const departure = entry.own ? previews.get(ship.id) : undefined
    if (departure !== undefined) {
      entry.departure = departure
      const origin = bodies.get(BodyRef.id(at))
      Assert.isDefined(origin)
      departures.push({ entry, origin, destination: departure.destination })
    }
    if (at.type === BodyRefType.PLANET) {
      planets.getOrInsert(at.planetId, []).push(entry)
    } else {
      stars.getOrInsert(at.starId, []).push(entry)
    }
  }
  return { bodies, planets, stars, flights, departures }
}
