import { Assert } from "@guillaume-docquier/tools-ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import type { PlanetView, WorldView } from "#api/types.ts"

export function homePlanet(view: WorldView): PlanetView {
  const home = view.galaxy.systems
    .flatMap(({ planets }) => planets)
    .find((planet) => planet.state === ObservationState.VISIBLE && planet.ownerPlayerId === view.player.id)
  Assert.isDefined(home)
  return home
}
