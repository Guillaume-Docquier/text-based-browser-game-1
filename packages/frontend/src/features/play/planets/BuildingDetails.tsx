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
  return (
    <>
      <BuildingHeader type={type} />
      <BuildingTraitItems metalDensity={metalDensity} owned={owned} traits={BuildingTraits[type]} />
    </>
  )
}

export function BuildingHeader({ type, selectable = false }: { type: BuildingType | undefined; selectable?: boolean }): ReactElement {
  const building = type === undefined ? undefined : BUILDING_PRESENTATION[type]
  const description = building?.description ?? (selectable ? "Select a building" : undefined)
  const Container = selectable ? "span" : "div"
  const Name = selectable ? "span" : "h2"
  return (
    <Container className="flex min-w-0 items-center gap-3 px-1.5 py-0.5 text-left whitespace-normal">
      {building === undefined ? (
        <EmptyHexIcon selectable={selectable} />
      ) : (
        <img src={building.art} alt="" className="size-[46px] shrink-0 object-contain" />
      )}
      <Container className="min-w-0">
        <Name className="block font-heading text-[19px] leading-6 font-semibold">{building?.name ?? "Empty hex"}</Name>
        {description !== undefined && <span className="block text-sm leading-[19px] font-normal text-muted-foreground">{description}</span>}
      </Container>
    </Container>
  )
}

function EmptyHexIcon({ selectable }: { selectable: boolean }): ReactElement {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 52 52"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className="size-[46px] shrink-0 text-muted-foreground"
    >
      <path d="M2 26 14 5h24l12 21-12 21H14Z" strokeDasharray="4 3" />
      {selectable && <path d="M19 26h14M26 19v14" strokeLinecap="round" />}
    </svg>
  )
}
