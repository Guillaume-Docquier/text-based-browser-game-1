import { Assert } from "@guillaume-docquier/tools-ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import type { Planet, PlayerView } from "#api/types.ts"

export function homePlanet(view: PlayerView): Planet {
  const home = view.galaxy.systems
    .flatMap(({ planets }) => planets)
    .find((planet) => planet.state === ObservationState.VISIBLE && planet.ownerPlayerId === view.player.id)
  Assert.isDefined(home)
  return home
}
