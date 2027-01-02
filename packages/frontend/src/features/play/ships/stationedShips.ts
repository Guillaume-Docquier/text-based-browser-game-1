import type { GameDetailsPlayer, ShipView, StationedShipView } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import type { Order, OrderOfType } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"
import { useOrderDraft } from "../orders/OrderPreviewContext.tsx"
import { usePlayGameContext } from "../PlayContext.tsx"
import { destinations, type Destination } from "./destinations.ts"
import { arrivalTime, SHIP_PRESENTATION } from "./shipPresentation.ts"

type OrderPreview<T extends typeof OrderType.MOVE_SHIP | typeof OrderType.CLAIM_PLANET> = { type: T } & (
  | { state: "draft" }
  | { state: "committed"; order: OrderOfType<T> }
)
export type Departure = OrderPreview<typeof OrderType.MOVE_SHIP> & { destination: Destination }
export type Claim = OrderPreview<typeof OrderType.CLAIM_PLANET>
type ShipPreview = Departure | Claim
type ShipIdentity = {
  name: string
  ownerName: string
  color: string
  own: boolean
}
export type StationEntry = ShipIdentity & {
  ship: StationedShipView
  station: Destination
  departure?: Departure
  claim?: Claim
}

export type Flight = ShipIdentity & {
  ship: ShipView
  station?: never
  departure?: never
  claim?: never
} & (
    | { visibility: "limited"; orientationDegrees: number }
    | { visibility: "full"; origin: Destination; destination: Destination; arrival: string }
  )

export type ShipEntry = StationEntry | Flight

export type Stations = {
  bodies: ReadonlyMap<string, Destination>
  flights: Flight[]
  departures: Array<{ entry: StationEntry; origin: Destination; destination: Destination }>
  planets: Map<PlanetId, StationEntry[]>
  stars: Map<StarId, StationEntry[]>
}

export function planetClaimState(ships: readonly StationEntry[]): Claim["state"] | undefined {
  if (ships.some(({ claim }) => claim?.state === "committed")) {
    return "committed"
  }
  return ships.some(({ claim }) => claim?.state === "draft") ? "draft" : undefined
}

export function useStations(): Stations {
  const { worldView, gameDetails, committedOrders } = usePlayGameContext()
  const draft = useOrderDraft()?.details
  const bodies = destinations(worldView.galaxy)
  const previews = new Map<string, ShipPreview>()
  if (draft?.type === OrderType.MOVE_SHIP) {
    const destination = bodyAt(bodies, draft.destination)
    previews.set(draft.shipId, { type: draft.type, state: "draft", destination })
  }
  if (draft?.type === OrderType.CLAIM_PLANET) {
    previews.set(draft.shipId, { type: draft.type, state: "draft" })
  }
  for (const order of committedOrders ?? []) {
    const preview = committedPreview(order, bodies)
    if (preview !== undefined) {
      previews.set(preview.order.shipId, preview)
    }
  }
  return stationedShips(worldView.ships, gameDetails.players, worldView.player.id, bodies, previews)
}

function committedPreview(
  order: Order,
  bodies: ReadonlyMap<string, Destination>,
): Extract<ShipPreview, { state: "committed" }> | undefined {
  if (order.type === OrderType.MOVE_SHIP) {
    const destination = bodyAt(bodies, order.destination)
    return { type: order.type, state: "committed", destination, order }
  }
  if (order.type === OrderType.CLAIM_PLANET) {
    return { type: order.type, state: "committed", order }
  }
  return undefined
}

function bodyAt(bodies: ReadonlyMap<string, Destination>, ref: BodyRef): Destination {
  const body = bodies.get(BodyRef.id(ref))
  Assert.isDefined(body)
  return body
}

function addStationedShip(stations: Stations, entry: StationEntry, preview: ShipPreview | undefined): void {
  const { at } = entry.ship.navigation
  switch (preview?.type) {
    case OrderType.MOVE_SHIP:
      entry.departure = preview
      stations.departures.push({ entry, origin: entry.station, destination: preview.destination })
      break
    case OrderType.CLAIM_PLANET:
      entry.claim = preview
      break
  }
  if (at.type === BodyRefType.PLANET) {
    stations.planets.getOrInsert(at.planetId, []).push(entry)
  } else {
    stations.stars.getOrInsert(at.starId, []).push(entry)
  }
}

export function stationedShips(
  ships: readonly ShipView[],
  players: readonly GameDetailsPlayer[],
  currentPlayerId: PlayerId,
  bodies: ReadonlyMap<string, Destination>,
  previews: ReadonlyMap<string, ShipPreview> = new Map(),
): Stations {
  const stations: Stations = { bodies, planets: new Map(), stars: new Map(), flights: [], departures: [] }
  for (const ship of ships) {
    const owner = players.find(({ id }) => id === ship.ownerPlayerId)
    Assert.isDefined(owner)
    const identity = {
      name: SHIP_PRESENTATION[ship.type].name,
      ownerName: owner.alias,
      color: PLAYER_COLOR_HEX[owner.color],
      own: owner.id === currentPlayerId,
    }
    const { navigation } = ship
    if (navigation.type === NavigationStateType.STATIONED) {
      const entry = { ...identity, ship: { ...ship, navigation }, station: bodyAt(bodies, navigation.at) }
      addStationedShip(stations, entry, identity.own ? previews.get(ship.id) : undefined)
    } else if (navigation.visibility === "limited") {
      stations.flights.push({ ...identity, ship, visibility: navigation.visibility, orientationDegrees: navigation.orientationDegrees })
    } else {
      stations.flights.push({
        ...identity,
        ship,
        visibility: navigation.visibility,
        origin: bodyAt(bodies, navigation.origin),
        destination: bodyAt(bodies, navigation.destination),
        arrival: arrivalTime(navigation),
      })
    }
  }
  return stations
}
