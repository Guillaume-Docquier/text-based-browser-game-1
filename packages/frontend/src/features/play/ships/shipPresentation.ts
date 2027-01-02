import type { InTransitNavigationView } from "@api-types"
import { Eye, Flag, type LucideIcon, Truck } from "lucide-react"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"

type ShipPresentation = {
  name: string
  description: string
  Icon: LucideIcon
}

export const SHIP_PRESENTATION: Record<ShipType, ShipPresentation> = {
  [ShipType.SCOUT]: { name: "Scout", description: "A light reconnaissance ship.", Icon: Eye },
  [ShipType.TRANSPORT]: { name: "Transport", description: "Hauls cargo between planets.", Icon: Truck },
  [ShipType.COLONY]: { name: "Colony ship", description: "Claims an unowned planet.", Icon: Flag },
}

export function arrivalTime({ turnsRequired, turnsTraveled }: InTransitNavigationView): string {
  const remaining = turnsRequired - turnsTraveled
  return `${remaining} ${remaining === 1 ? "turn" : "turns"}`
}
