import { cn } from "cn"
import type { ReactElement } from "react"
import type { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"

export type SurfaceBuilding = { type: BuildingType; state: "built" | "draft" | "committed" }

const CENTER = [0, 0] as const
const INNER_RING = [
  [0, -2],
  [1, -1],
  [1, 1],
  [0, 2],
  [-1, 1],
  [-1, -1],
] as const
const OUTER_RING = [
  [0, -4],
  [1, -3],
  [2, -2],
  [2, 0],
  [2, 2],
  [1, 3],
  [0, 4],
  [-1, 3],
  [-2, 2],
  [-2, 0],
  [-2, -2],
  [-1, -3],
] as const
const POSITIONS = [CENTER, ...INNER_RING, ...OUTER_RING]
const HEXAGON = "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)"

export function PlanetSurfaceGrid({
  count,
  buildingsByArea,
  selected,
  onPreview,
  onSelect,
}: {
  count: number
  buildingsByArea: ReadonlyMap<number, SurfaceBuilding>
  selected: number | undefined
  onPreview: (area: number | undefined) => void
  onSelect: (area: number) => void
}): ReactElement {
  return (
    <div className="grid flex-1 place-items-center [container-type:size]">
      <div className="relative aspect-square w-[min(100cqw,100cqh)]">
        {POSITIONS.slice(0, count).map(([column, halfRow], index) => {
          const area = index + 1
          return (
            <SurfaceHex
              key={area}
              area={area}
              building={buildingsByArea.get(area)}
              selected={selected === area}
              left={50 + column * 10 * Math.sqrt(3)}
              top={50 + halfRow * 10}
              onPreview={onPreview}
              onSelect={onSelect}
            />
          )
        })}
      </div>
    </div>
  )
}

const HEX_STYLES = {
  built: { border: "", fill: "", artwork: "" },
  draft: {
    border: "bg-[repeating-linear-gradient(135deg,var(--color-amber-400)_0_4px,var(--color-amber-950)_4px_8px)]",
    fill: "inset-[3px] group-aria-pressed:inset-[3px] group-aria-pressed:bg-card",
    artwork: "opacity-55",
  },
  committed: {
    border: "bg-teal-500 hover:bg-teal-400 aria-pressed:bg-teal-300",
    fill: "inset-[3px] group-aria-pressed:inset-[4px] group-aria-pressed:bg-card",
    artwork: "",
  },
}

function SurfaceHex({
  area,
  building,
  selected,
  left,
  top,
  onPreview,
  onSelect,
}: {
  area: number
  building: SurfaceBuilding | undefined
  selected: boolean
  left: number
  top: number
  onPreview: (area: number | undefined) => void
  onSelect: (area: number) => void
}): ReactElement {
  const presentation = building === undefined ? undefined : BUILDING_PRESENTATION[building.type]
  const styles = HEX_STYLES[building?.state ?? "built"]

  return (
    <button
      type="button"
      aria-label={`Area ${area}`}
      aria-description={presentation?.name ?? "Empty area"}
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
        "group absolute aspect-[1.1547] h-[19%] -translate-x-1/2 -translate-y-1/2 cursor-pointer bg-muted-foreground/60 hover:bg-foreground aria-pressed:bg-primary focus-visible:bg-ring",
        styles.border,
      )}
      style={{ clipPath: HEXAGON, left: `${left}%`, top: `${top}%` }}
    >
      <span
        style={{ clipPath: HEXAGON }}
        className={cn(
          "absolute inset-px bg-card group-focus-visible:inset-1 group-aria-pressed:inset-0.5 group-aria-pressed:bg-primary",
          styles.fill,
        )}
      />
      <span className="absolute inset-px grid place-items-center text-2xl font-light text-muted-foreground group-hover:text-foreground group-aria-pressed:text-primary-foreground">
        {presentation !== undefined ? (
          <img src={presentation.art} alt="" className={cn("aspect-square w-[63%] object-contain", styles.artwork)} />
        ) : (
          "+"
        )}
      </span>
    </button>
  )
}
