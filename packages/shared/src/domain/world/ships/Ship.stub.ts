import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import type { Ship } from "./Ship.ts"
import { ShipId } from "./ShipId.ts"
import { NavigationState } from "./ShipNavigation.ts"
import { ShipType } from "./ShipType.ts"

export function createShipStub({ id, ownerPlayerId, type, navigation }: Partial<UnbrandedProperties<Ship>> = {}): Ship {
  return {
    id: ShipId.create(id),
    ownerPlayerId: PlayerId.create(ownerPlayerId),
    type: type ?? ShipType.TRANSPORT,
    navigation: navigation ?? { type: NavigationState.STATIONED, at: { type: "PLANET", planetId: PlanetId.create("terra") } },
  }
}
