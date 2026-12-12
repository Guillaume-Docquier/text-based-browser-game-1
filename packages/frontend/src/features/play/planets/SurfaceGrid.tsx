import type { ReactElement } from "react"
import type { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { BUILDING_PRESENTATION } from "./buildingPresentation.ts"

export type SurfaceBuilding = { type: BuildingType; state?: "draft" | "committed" }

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

export function SurfaceGrid({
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
          const building = buildingsByArea.get(area)
          const presentation = building === undefined ? undefined : BUILDING_PRESENTATION[building.type]
          const state = building?.state
          const description = presentation?.name ?? "Empty area"
          return (
            <button
              key={area}
              type="button"
              aria-label={`Area ${area}`}
              aria-description={state === undefined ? description : `${description}, ${state} construction`}
              aria-pressed={selected === area}
              onMouseEnter={() => {
                onPreview(area)
              }}
              onMouseLeave={() => {
                onPreview(undefined)
              }}
              onClick={() => {
                onSelect(area)
              }}
              className="group absolute h-[19%] aspect-[1.1547] -translate-x-1/2 -translate-y-1/2 cursor-pointer bg-muted-foreground/60 hover:bg-foreground aria-pressed:bg-primary focus-visible:bg-ring"
              style={{ clipPath: HEXAGON, left: `${50 + column * 10 * Math.sqrt(3)}%`, top: `${50 + halfRow * 10}%` }}
            >
              <span
                style={{ clipPath: HEXAGON }}
                className={
                  state === undefined
                    ? "absolute inset-px bg-card group-focus-visible:inset-1 group-aria-pressed:inset-0.5 group-aria-pressed:bg-primary"
                    : state === "draft"
                      ? "absolute inset-0.5 bg-[repeating-linear-gradient(135deg,#153b42_0_5px,#234d55_5px_7px)]"
                      : "absolute inset-1 bg-[repeating-linear-gradient(135deg,#483716_0_7px,#6a5223_7px_10px)]"
                }
              />
              <span className="absolute inset-px grid place-items-center text-2xl font-light text-muted-foreground group-hover:text-foreground group-aria-pressed:text-primary-foreground">
                {presentation !== undefined ? (
                  <img
                    src={presentation.art}
                    alt=""
                    className={`aspect-square w-[63%] object-contain ${state === "draft" ? "opacity-50 grayscale" : ""}`}
                  />
                ) : (
                  "+"
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
