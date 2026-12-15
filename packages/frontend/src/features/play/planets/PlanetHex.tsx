import { cn } from "cn"
import type { ReactElement } from "react"
import type { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"

export type PlanetHexContent = {
  state: "built" | "draft" | "committed"
  buildingType: BuildingType
}

const HEXAGON = "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)"

export function PlanetHex({
  area,
  content,
  selected,
  onPreview,
  onSelect,
}: {
  area: number
  content: PlanetHexContent | undefined
  selected: boolean
  onPreview: (area: number | undefined) => void
  onSelect: (area: number) => void
}): ReactElement {
  const presentation = content === undefined ? undefined : BUILDING_PRESENTATION[content.buildingType]
  const construction = content?.state === "built" ? undefined : content?.state
  const description = describeArea(content)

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
      className="group pointer-events-auto relative grid size-full cursor-pointer place-items-center bg-muted-foreground/60 hover:bg-foreground aria-pressed:bg-primary focus-visible:bg-foreground"
      style={{ clipPath: HEXAGON }}
    >
      <span
        style={{ clipPath: HEXAGON }}
        className={cn(
          "absolute inset-px bg-card group-focus-visible:inset-1",
          construction === undefined ? "group-aria-pressed:bg-primary" : "group-aria-pressed:inset-[4%]",
        )}
      />
      {construction !== undefined && <ConstructionOutline state={construction} />}
      <span className="absolute inset-px grid place-items-center text-2xl font-light text-muted-foreground group-hover:text-foreground group-aria-pressed:text-primary-foreground">
        {presentation === undefined ? (
          "+"
        ) : (
          <img
            src={presentation.art}
            alt=""
            className={cn("aspect-square w-[63%] object-contain", construction === "draft" && "opacity-75 grayscale-50")}
          />
        )}
      </span>
    </button>
  )
}

function describeArea(content: PlanetHexContent | undefined): string {
  if (content === undefined) {
    return "Empty area"
  }
  const { name } = BUILDING_PRESENTATION[content.buildingType]
  return content.state === "built" ? name : `${name}, ${content.state} construction`
}

function ConstructionOutline({ state }: { state: "draft" | "committed" }): ReactElement {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 86.6"
      className={cn(
        "absolute size-full group-aria-pressed:size-[91%]",
        state === "draft"
          ? "fill-sky-400/10 stroke-sky-300"
          : "fill-amber-400/10 stroke-amber-300 text-amber-400/20 bg-[repeating-linear-gradient(135deg,transparent_0_5px,currentColor_5px_6px)]",
      )}
    >
      <polygon
        points="27,3.46 73,3.46 96,43.3 73,83.14 27,83.14 4,43.3"
        pathLength="120"
        strokeDasharray={state === "draft" ? "3 2" : "8 2"}
        strokeWidth="3"
      />
    </svg>
  )
}
