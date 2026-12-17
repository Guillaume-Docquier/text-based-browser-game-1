import { Assert } from "@guillaume-docquier/tools-ts"
import type { Destination } from "./destinations.ts"
import type { StationedShip, Stations } from "./stationedShips.ts"

export type ShipRow = {
  entry: StationedShip
  origin: Destination
  destination: Destination | undefined
}

export function shipRows(stations: Stations): ShipRow[] {
  const rows: ShipRow[] = []
  for (const [id, entries] of [...stations.planets, ...stations.stars]) {
    const origin = stations.bodies.get(id)
    Assert.isDefined(origin)
    for (const entry of entries) {
      const destination = entry.departure?.state === "committed" ? entry.departure.destination : undefined
      rows.push({ entry, origin, destination })
    }
  }
  return [...rows, ...stations.flights]
}
