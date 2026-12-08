import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import commandCenterArt from "@/assets/buildings/command-center.png"

export const BUILDING_PRESENTATION = {
  [BuildingType.COMMAND_CENTER]: {
    name: "Command center",
    description: "Allows 1 construction per turn.",
    art: commandCenterArt,
  },
} satisfies Record<BuildingType, { name: string; description: string; art: string }>
