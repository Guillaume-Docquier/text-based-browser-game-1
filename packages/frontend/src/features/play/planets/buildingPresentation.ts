import type { BuildingType } from "shared/domain/world/buildings/Building.ts"
import type { BuildingDefinition } from "shared/domain/world/buildings/buildingDefinitions.ts"
import { itemName } from "shared/domain/world/Item.ts"
import commandCenterArt from "@/assets/buildings/command-center.png"
import mineArt from "@/assets/buildings/mine.png"
import refineryArt from "@/assets/buildings/refinery.png"
import shipyardArt from "@/assets/buildings/shipyard.png"
import tradeCenterArt from "@/assets/buildings/trade-center.png"

export const BUILDING_APPEARANCE = {
  COMMAND_CENTER: { name: "Command center", art: commandCenterArt },
  TRADE_CENTER: { name: "Trade center", art: tradeCenterArt },
  SHIPYARD: { name: "Shipyard", art: shipyardArt },
  REFINERY: { name: "Refinery", art: refineryArt },
  MINE: { name: "Mine", art: mineArt },
} satisfies Record<BuildingType, { name: string; art: string }>

export function buildingDescription({ actions, income, extractsMetal }: BuildingDefinition): string {
  const lines: string[] = []
  if (income > 0) {
    lines.push(`Produces ${income} credits per turn.`)
  }
  if (extractsMetal) {
    lines.push("Extracts metal from the planet's remaining deposit.")
  }
  for (const action of actions) {
    switch (action.type) {
      case "construction":
        lines.push("Allows 1 construction per turn.")
        break
      case "shipbuilding":
        lines.push("Builds 1 ship per turn.")
        break
      case "refining":
        lines.push(
          `Refines ${action.recipe.inputCount} ${itemName(action.recipe.input).toLowerCase()} into ${itemName(action.recipe.output).toLowerCase()}.`,
        )
        break
    }
  }
  return lines.join(" ")
}
