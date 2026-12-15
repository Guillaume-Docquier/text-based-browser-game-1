import type { Player, Ship } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import type { StarId } from "shared/domain/world/stars/StarId.ts"
import { PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"

const names = {
  [ShipType.TRANSPORT]: "Transport",
  [ShipType.SCOUT]: "Scout",
  [ShipType.COLONY]: "Colony ship",
}

export type StationedShip = {
  ship: Ship
  name: string
  ownerName: string
  color: string
  own: boolean
}

export type Stations = {
  planets: Map<PlanetId, StationedShip[]>
  stars: Map<StarId, StationedShip[]>
}

export function stationedShips(ships: readonly Ship[], players: readonly Player[], currentPlayerId: PlayerId): Stations {
  const planets = new Map<PlanetId, StationedShip[]>()
  const stars = new Map<StarId, StationedShip[]>()
  for (const ship of ships) {
    if (ship.navigation.type !== NavigationStateType.STATIONED) {
      continue
    }
    const owner = players.find(({ id }) => id === ship.ownerPlayerId)
    Assert.isDefined(owner)
    const entry = {
      ship,
      name: names[ship.type],
      ownerName: owner.alias,
      color: PLAYER_COLOR_HEX[owner.color],
      own: owner.id === currentPlayerId,
    }
    const { at } = ship.navigation
    if (at.type === BodyRefType.PLANET) {
      planets.getOrInsert(at.planetId, []).push(entry)
    } else {
      stars.getOrInsert(at.starId, []).push(entry)
    }
  }
  return { planets, stars }
}
