import type { UnbrandedProperties } from "@guillaume-docquier/tools-ts"
import { PlayerId } from "#shared/domain/players/PlayerId.ts"
import { BodyRef } from "#shared/domain/world/BodyRef.ts"
import { PlanetId } from "#shared/domain/world/planets/PlanetId.ts"
import { NavigationState } from "./NavigationState.ts"
import type { Ship } from "./Ship.ts"
import { ShipId } from "./ShipId.ts"
import { ShipType } from "./ShipType.ts"

export function createShipStub({ id, ownerPlayerId, type, navigation }: Partial<UnbrandedProperties<Ship>> = {}): Ship {
  return {
    id: ShipId.create(id),
    ownerPlayerId: PlayerId.create(ownerPlayerId),
    type: type ?? ShipType.TRANSPORT,
    navigation: navigation ?? NavigationState.stationed({ at: BodyRef.planet({ planetId: PlanetId.create("terra") }) }),
  }
}
