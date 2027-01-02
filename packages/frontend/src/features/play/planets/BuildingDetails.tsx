import type { ReactElement } from "react"
import type { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { BuildingTraitItems, type OwnedBuilding } from "./building-traits/BuildingTraitItems.tsx"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"

export function BuildingDetails({
  type,
  metalDensity,
  owned,
}: {
  type: BuildingType
  metalDensity: number
  owned?: OwnedBuilding | undefined
}): ReactElement {
  const presentation = BUILDING_PRESENTATION[type]
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <img src={presentation.art} alt="" className="size-16 shrink-0 object-contain" />
        <div className="min-w-0 flex-1 basis-32">
          <h3 className="font-heading text-lg font-semibold">{presentation.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{presentation.description}</p>
        </div>
      </div>
      <BuildingTraitItems metalDensity={metalDensity} owned={owned} traits={BuildingTraits[type]} />
    </>
  )
}
