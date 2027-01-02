import { Assert, type XY } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { BodyRefType } from "shared/domain/world/BodyRefType.ts"
import { NavigationStateType } from "shared/domain/world/ships/NavigationStateType.ts"
import type { Ship } from "shared/domain/world/ships/Ship.ts"
import type { PlanetViewWithContext } from "./getWorldView.repository.ts"
import type { ShipView } from "./ShipView.ts"
import type { StarView } from "./StarView.ts"

export function buildShipViews({
  playerId,
  ships,
  stars,
  planets,
}: {
  playerId: PlayerId
  ships: readonly Ship[]
  stars: readonly StarView[]
  planets: readonly PlanetViewWithContext[]
}): ShipView[] {
  const starsById = new Map(stars.map((star) => [star.id, star]))
  const planetsById = new Map(planets.map(({ planet }) => [planet.id, planet]))

  return ships.map((ship) => {
    const { navigation } = ship
    if (navigation.type === NavigationStateType.STATIONED) {
      return { ...ship, navigation }
    }
    if (ship.ownerPlayerId === playerId) {
      return { ...ship, navigation: { ...navigation, visibility: "full" } }
    }
    const target = navigation.destination
    const destination = target.type === BodyRefType.STAR ? starsById.get(target.starId) : planetsById.get(target.planetId)
    Assert.isDefined(destination)
    const orientationDegrees = calculateShipOrientation(ship, destination)
    return { ...ship, navigation: { type: NavigationStateType.IN_TRANSIT, visibility: "limited", orientationDegrees } }
  })
}

function calculateShipOrientation(ship: XY, destination: XY): number {
  const dx = destination.x - ship.x
  const dy = destination.y - ship.y
  return ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
}
