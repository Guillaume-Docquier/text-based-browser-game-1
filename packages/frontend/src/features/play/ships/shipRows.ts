import type { OrderType } from "shared/domain/orders/OrderType.ts"
import type { Destination } from "./destinations.ts"
import type { ShipEntry, StationEntry, Stations } from "./stationedShips.ts"

export type ShipRow = {
  entry: ShipEntry
  origin?: Destination
  order?: typeof OrderType.MOVE_SHIP | typeof OrderType.CLAIM_PLANET
  destination?: Destination | undefined
  arrival?: string
}

export function shipRows(stations: Stations): ShipRow[] {
  const rows: ShipRow[] = []
  for (const entries of [...stations.planets.values(), ...stations.stars.values()]) {
    rows.push(...entries.map(stationRow))
  }
  for (const entry of stations.flights) {
    rows.push(
      "orientationDegrees" in entry
        ? { entry, arrival: "Unknown" }
        : { entry, origin: entry.origin, destination: entry.destination, arrival: entry.arrival },
    )
  }
  return rows
}

function stationRow(entry: StationEntry): ShipRow {
  const preview = entry.departure ?? entry.claim
  if (preview?.state !== "committed") {
    return { entry, origin: entry.station }
  }
  return {
    entry,
    origin: entry.station,
    order: preview.order.type,
    destination: "destination" in preview ? preview.destination : undefined,
  }
}
