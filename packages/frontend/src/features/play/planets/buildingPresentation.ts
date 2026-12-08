import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import commandCenterArt from "@/assets/buildings/command-center.png"
import mineArt from "@/assets/buildings/mine.png"
import refineryArt from "@/assets/buildings/refinery.png"
import shipyardArt from "@/assets/buildings/shipyard.png"
import tradeCenterArt from "@/assets/buildings/trade-center.png"

type BuildingPresentation = {
  name: string
  description: string
  art: string
}

export const BUILDING_PRESENTATION: Record<BuildingType, BuildingPresentation> = {
  [BuildingType.COMMAND_CENTER]: {
    name: "Command center",
    description: "Allows 1 construction per turn.",
    art: commandCenterArt,
  },
  [BuildingType.TRADE_CENTER]: {
    name: "Trade center",
    description: "A market where people buy and sell goods. Generates credits.",
    art: tradeCenterArt,
  },
  [BuildingType.SHIPYARD]: {
    name: "Shipyard",
    description: "A dry dock for spacecraft.",
    art: shipyardArt,
  },
  [BuildingType.MINE]: {
    name: "Mine",
    description: "A drill site above an ore deposit.",
    art: mineArt,
  },
  [BuildingType.REFINERY]: {
    name: "Refinery",
    description: "A plant for processing raw materials.",
    art: refineryArt,
  },
}
