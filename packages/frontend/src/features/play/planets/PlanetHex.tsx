import { cn } from "cn"
import { Check } from "lucide-react"
import type { ReactElement } from "react"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import type { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { orderStyle } from "../orders/orderStyle.ts"
import { ClaimFlag } from "../ships/ClaimFlag.tsx"
import { SHIP_PRESENTATION } from "../ships/shipPresentation.ts"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"

export type ShipBuild = { state: "draft" | "committed"; shipType: ShipType }

export type PlanetHexContent =
  | { type: "claim"; state: "draft" | "committed" }
  | { type: "building"; buildingType: BuildingType; shipBuild?: ShipBuild | undefined }
  | { type: "construction"; state: "draft" | "committed"; buildingType: BuildingType }

const HEXAGON = "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)"

export function PlanetHex({
  area,
  content,
  showBuildPrompt,
  explored = false,
  selected,
  onPreview,
  onSelect,
}: {
  area: number
  content: PlanetHexContent | undefined
  showBuildPrompt: boolean
  explored?: boolean
  selected: boolean
  onPreview: (area: number | undefined) => void
  onSelect: (area: number) => void
}): ReactElement {
  const presentation = presentArea(content, showBuildPrompt)
  const { description, banner, construction, claim } = presentation

  return (
    <button
      type="button"
      aria-label={`Area ${area}`}
      aria-description={description}
      aria-pressed={selected}
      onMouseEnter={() => {
        onPreview(area)
      }}
      onMouseLeave={() => {
        onPreview(undefined)
      }}
      onClick={() => {
        onSelect(area)
      }}
      className={cn(
        "group @container pointer-events-auto relative grid size-full cursor-pointer place-items-center bg-muted-foreground/60 hover:bg-foreground focus-visible:bg-foreground",
        explored ? "aria-pressed:bg-foreground/80" : "aria-pressed:bg-primary",
      )}
      style={{ clipPath: HEXAGON }}
    >
      <span
        style={{ clipPath: HEXAGON }}
        className={cn(
          "absolute inset-px bg-card group-focus-visible:inset-1",
          explored
            ? "group-aria-pressed:inset-[3%] group-aria-pressed:bg-muted"
            : construction === undefined
              ? "group-aria-pressed:bg-primary"
              : "group-aria-pressed:inset-[4%]",
        )}
      />
      {construction !== undefined && <ConstructionOutline state={construction} />}
      <HexArtwork {...presentation} />
      {claim !== undefined && (
        <span className="absolute w-[40%] aspect-[40/46]">
          <ClaimFlag state={claim} />
        </span>
      )}
      {banner !== undefined && <ShipBuildBanner {...banner} />}
    </button>
  )
}

type AreaPresentation = {
  description: string
  placeholder?: string
  art?: string
  banner?: ShipBanner
  construction?: "draft" | "committed"
  claim?: "draft" | "committed"
}

function HexArtwork({ art, banner, construction, placeholder }: AreaPresentation): ReactElement {
  return (
    <span className="absolute inset-px grid place-items-center text-2xl font-light text-muted-foreground group-hover:text-foreground group-aria-pressed:text-primary-foreground">
      {art === undefined ? (
        placeholder
      ) : (
        <img
          src={art}
          alt=""
          className={cn(
            "aspect-square object-contain",
            banner === undefined ? "w-[63%]" : "w-[55%] -translate-y-[16%] @max-[92px]:w-[48%] @max-[92px]:-translate-y-[23%]",
            construction === "draft" && "opacity-75 grayscale-50",
          )}
        />
      )}
    </span>
  )
}

type ShipBanner = { name: string; state: ShipBuild["state"] }

function ShipBuildBanner({ name, state }: ShipBanner): ReactElement {
  return (
    <span
      className={cn(
        "absolute inset-x-0 bottom-[16%] flex h-[22%] items-center justify-center gap-[0.12em] text-[min(11cqw,0.875rem)] leading-none font-bold tracking-tight whitespace-nowrap @max-[92px]:bottom-[20%] @max-[92px]:h-[26%] @max-[92px]:text-[13.5cqw]",
        orderStyle[state].banner,
      )}
    >
      <Check aria-hidden="true" className="size-[1em] @max-[92px]:hidden" strokeWidth={3} />
      {name}
    </span>
  )
}

function presentArea(content: PlanetHexContent | undefined, showBuildPrompt: boolean): AreaPresentation {
  if (content === undefined) {
    return { description: "Empty area", placeholder: showBuildPrompt ? "+" : "" }
  }
  switch (content.type) {
    case "claim": {
      const { name, art } = BUILDING_PRESENTATION[BuildingType.COMMAND_CENTER]
      return { art, construction: content.state, claim: content.state, description: `${name}, ${content.state} claim` }
    }
    case "construction": {
      const { name, art } = BUILDING_PRESENTATION[content.buildingType]
      return { art, construction: content.state, description: `${name}, ${content.state} construction` }
    }
    case "building": {
      const { name, art } = BUILDING_PRESENTATION[content.buildingType]
      if (content.shipBuild === undefined) {
        return { art, description: name }
      }
      const { state, shipType } = content.shipBuild
      const shipName = SHIP_PRESENTATION[shipType].name
      return { art, banner: { name: shipName, state }, description: `${name}, ${shipName} build ${state}` }
    }
  }
}

function ConstructionOutline({ state }: { state: "draft" | "committed" }): ReactElement {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 86.6"
      className={cn("absolute size-full group-aria-pressed:size-[91%]", orderStyle[state].outline)}
    >
      <polygon
        points="27,3.46 73,3.46 96,43.3 73,83.14 27,83.14 4,43.3"
        pathLength="120"
        strokeDasharray={orderStyle[state].dash}
        strokeWidth="3"
      />
    </svg>
  )
}
