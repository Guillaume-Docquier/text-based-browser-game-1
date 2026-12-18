import { Assert } from "@guillaume-docquier/tools-ts"
import type { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Destination } from "./destinations.ts"
import type { StationedShip, Stations } from "./stationedShips.ts"

export type ShipRow = {
  entry: StationedShip
  origin: Destination
  order?: typeof OrderType.MOVE_SHIP | typeof OrderType.CLAIM_PLANET
  destination: Destination | undefined
}

export function shipRows(stations: Stations): ShipRow[] {
  const rows: ShipRow[] = []
  for (const [id, entries] of [...stations.planets, ...stations.stars]) {
    const origin = stations.bodies.get(id)
    Assert.isDefined(origin)
    for (const entry of entries) {
      const preview = entry.departure ?? entry.claim
      const committed = preview?.state === "committed" ? preview : undefined
      const destination = committed !== undefined && "destination" in committed ? committed.destination : undefined
      rows.push({ entry, origin, order: committed?.order.type, destination })
    }
  }
  return [...rows, ...stations.flights]
}
