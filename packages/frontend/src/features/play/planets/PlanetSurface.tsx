import type { ReactElement } from "react"
import type { Claim } from "../ships/stationedShips.ts"
import { PlanetHex, type PlanetHexContent } from "./PlanetHex.tsx"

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

export function PlanetSurface({
  count,
  showBuildPrompt,
  contents,
  claim,
  selected,
  onPreview,
  onSelect,
}: {
  count: number
  showBuildPrompt: boolean
  contents: ReadonlyMap<number, PlanetHexContent>
  claim: Claim["state"] | undefined
  selected: number | undefined
  onPreview: (area: number | undefined) => void
  onSelect: (area: number) => void
}): ReactElement {
  return (
    <div className="grid flex-1 place-items-center [container-type:size]">
      <div className="relative aspect-square w-[min(100cqw,100cqh)]">
        {POSITIONS.slice(0, count).map(([column, halfRow], index) => {
          const area = index + 1
          const content: PlanetHexContent | undefined =
            area === 1 && claim !== undefined ? { state: claim, claim: true } : contents.get(area)
          return (
            <div
              key={area}
              className="pointer-events-none absolute h-[19%] aspect-[1.1547] -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${50 + column * 10 * Math.sqrt(3)}%`, top: `${50 + halfRow * 10}%` }}
            >
              <PlanetHex
                area={area}
                content={content}
                showBuildPrompt={showBuildPrompt}
                selected={selected === area}
                onPreview={onPreview}
                onSelect={onSelect}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
