import type { Planet, PlanetSize } from "@api-types"
import { ArrowLeft } from "lucide-react"
import type { ReactElement } from "react"
import { AREA_RANGES } from "shared/domain/world/planets/PlanetSize.ts"
import { ObservationState } from "shared/game-rules/visibility/VisibilityRules.ts"
import { Button } from "@/components/button.tsx"
import { PLANET_BIOME_COLORS } from "@/features/play/galaxy/star-system/planetBiomeColors.ts"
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
  planet,
  onBack,
  showBuildPrompt,
  contents,
  claim,
  selected,
  onPreview,
  onSelect,
}: {
  planet: Planet
  onBack: () => void
  showBuildPrompt: boolean
  contents: ReadonlyMap<number, PlanetHexContent>
  claim: Claim["state"] | undefined
  selected: number | undefined
  onPreview: (area: number | undefined) => void
  onSelect: (area: number) => void
}): ReactElement {
  return (
    <section
      aria-label="Planet surface"
      className="flex min-h-80 flex-col bg-muted p-3"
      style={{
        background:
          planet.state === ObservationState.UNKNOWN
            ? "radial-gradient(ellipse, #0c1320, #04070d)"
            : `radial-gradient(ellipse, color-mix(in srgb, ${PLANET_BIOME_COLORS[planet.biome]} 18%, var(--background)), var(--background))`,
      }}
    >
      <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
        <ArrowLeft />
        Back to star system
      </Button>

      {planet.state === ObservationState.UNKNOWN ? (
        <UnknownSurface size={planet.size} />
      ) : (
        <HexGrid count={planet.area}>
          {(area) => {
            const content: PlanetHexContent | undefined =
              area === 1 && claim !== undefined ? { state: claim, claim: true } : contents.get(area)

            return (
              <PlanetHex
                explored={planet.state === ObservationState.EXPLORED}
                area={area}
                content={content}
                showBuildPrompt={showBuildPrompt}
                selected={selected === area}
                onPreview={onPreview}
                onSelect={onSelect}
              />
            )
          }}
        </HexGrid>
      )}
    </section>
  )
}

function UnknownSurface({ size }: { size: PlanetSize }): ReactElement {
  const { min, max } = AREA_RANGES[size]
  return <HexGrid count={max}>{(area) => <UnknownHex guaranteed={area <= min} />}</HexGrid>
}

function HexGrid({ count, children }: { count: number; children: (area: number) => ReactElement }): ReactElement {
  return (
    <div className="grid flex-1 place-items-center [container-type:size]">
      <div className="relative aspect-square w-[min(100cqw,100cqh)]">
        {POSITIONS.slice(0, count).map(([column, halfRow], index) => {
          const area = index + 1
          return (
            <div
              key={area}
              className="pointer-events-none absolute h-[19%] aspect-[1.1547] -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${50 + column * 10 * Math.sqrt(3)}%`, top: `${50 + halfRow * 10}%` }}
            >
              {children(area)}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function UnknownHex({ guaranteed }: { guaranteed: boolean }): ReactElement {
  return (
    <svg
      role="img"
      aria-label={guaranteed ? "Guaranteed area, unknown contents" : "Possible area, unknown contents"}
      viewBox="0 0 100 86.6"
      className="size-full"
    >
      <polygon
        points="25.5,1 74.5,1 99,43.3 74.5,85.6 25.5,85.6 1,43.3"
        className={guaranteed ? "fill-card stroke-muted-foreground/65" : "fill-none stroke-slate-400/50"}
        strokeDasharray={guaranteed ? undefined : "5 5"}
        vectorEffect="non-scaling-stroke"
      />
      <text
        x="50"
        y="45"
        dominantBaseline="central"
        textAnchor="middle"
        fontSize="30"
        className={guaranteed ? "fill-muted-foreground" : "fill-slate-400/70"}
        fontWeight="600"
      >
        ?
      </text>
    </svg>
  )
}
