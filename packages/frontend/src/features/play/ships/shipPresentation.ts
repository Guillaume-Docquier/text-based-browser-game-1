import type { InTransitNavigationView } from "@api-types"
import { Eye, Flag, type LucideIcon, Truck } from "lucide-react"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"

type ShipPresentation = {
  name: string
  Icon: LucideIcon
}

export const SHIP_PRESENTATION: Record<ShipType, ShipPresentation> = {
  [ShipType.SCOUT]: { name: "Scout", Icon: Eye },
  [ShipType.TRANSPORT]: { name: "Transport", Icon: Truck },
  [ShipType.COLONY]: { name: "Colony ship", Icon: Flag },
}

export function arrivalTime({ turnsRequired, turnsTraveled }: InTransitNavigationView): string {
  const remaining = turnsRequired - turnsTraveled
  return `${remaining} ${remaining === 1 ? "turn" : "turns"}`
}
