import { mulberry32Prng, Range, Rng, type XY } from "@guillaume-docquier/tools-ts"
import { type PropsWithChildren, type ReactElement, useId } from "react"
import type { ScanSource } from "./scanSources.ts"
import { GALAXY_UNITS_PER_LY, galaxyPosition, SYSTEM_UNITS_PER_LY, systemPosition } from "./shipGeometry.ts"
import type { ViewBounds } from "./useMapPanZoom.ts"

type Disc = XY & { id: string; radius: number; fade: number }

function coverage(sources: readonly ScanSource[], bounds: ViewBounds, pixelsPerUnit: number, star: XY | undefined): Disc[] | "full" {
  const discs: Disc[] = []
  const { left, right, top, bottom } = bounds
  const units = star === undefined ? GALAXY_UNITS_PER_LY : SYSTEM_UNITS_PER_LY
  for (const source of sources) {
    const { x, y } = star === undefined ? galaxyPosition(source) : systemPosition(star, source)
    const radius = source.range * units
    const nearest = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom))
    if (nearest >= radius) {
      continue
    }

    const fade = Math.min(radius * 0.23, 44 / pixelsPerUnit)
    const farthest = Math.hypot(Math.max(x - left, right - x), Math.max(y - top, bottom - y))
    if (farthest <= radius - fade) {
      return "full"
    }
    discs.push({ id: source.id, x, y, radius, fade })
  }
  return discs
}

const TILE = 256
function starField(): XY[] {
  const rng = Rng.create(mulberry32Prng(706))
  const coordinate = Range.integer({ min: 0, max: TILE - 1 })
  return Array.from({ length: 134 }, () => ({ x: rng.int(coordinate), y: rng.int(coordinate) }))
}
const STARS = starField()

function Sky({ id, pixelsPerUnit }: { id: string; pixelsPerUnit: number }): ReactElement {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={TILE} height={TILE} patternTransform={`scale(${1 / pixelsPerUnit})`}>
      <rect width={TILE} height={TILE} fill="#0e203c" />
      <circle cx="92" cy="130" r="112" fill={`url(#${id}-haze)`} />
      {STARS.map(({ x, y }, i) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={i % 11 === 0 ? 0.85 : 0.55} fill="#bedbff" opacity={0.16 + (i % 4) * 0.08} />
      ))}
    </pattern>
  )
}

export function Starlight({
  scans,
  bounds,
  pixelsPerUnit,
  star,
  children,
}: PropsWithChildren<{
  scans: readonly ScanSource[]
  bounds: ViewBounds
  pixelsPerUnit: number
  star?: XY
}>): ReactElement | null {
  const id = useId()
  const discs = coverage(scans, bounds, pixelsPerUnit, star)
  if (discs !== "full" && discs.length === 0) {
    return null
  }

  // CONSTRAINT: At system scale a scan can span millions of units. Paint the gradient only over the viewport.
  const rect = { x: bounds.left, y: bounds.top, width: bounds.right - bounds.left, height: bounds.bottom - bounds.top }
  return (
    <g pointerEvents="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-haze`}>
          <stop stopColor="#3867ad" stopOpacity="0.23" />
          <stop offset="1" stopColor="#3867ad" stopOpacity="0" />
        </radialGradient>
        <Sky id={id} pixelsPerUnit={pixelsPerUnit} />
        {discs !== "full" && (
          <mask id={`${id}-coverage`} maskUnits="userSpaceOnUse" {...rect}>
            {discs.map((disc) => (
              <Scan key={disc.id} id={`${id}-${disc.id}`} disc={disc} bounds={bounds} />
            ))}
          </mask>
        )}
      </defs>
      <g mask={discs === "full" ? undefined : `url(#${id}-coverage)`}>
        <rect {...rect} fill={`url(#${id})`} />
        {children}
      </g>
    </g>
  )
}

function Scan({ id, disc, bounds }: { id: string; disc: Disc; bounds: ViewBounds }): ReactElement {
  const { x, y, radius, fade } = disc
  const left = Math.max(bounds.left, x - radius)
  const top = Math.max(bounds.top, y - radius)
  return (
    <>
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={x} cy={y} r={radius}>
        <stop offset={1 - fade / radius} stopColor="white" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </radialGradient>
      <rect
        x={left}
        y={top}
        width={Math.min(bounds.right, x + radius) - left}
        height={Math.min(bounds.bottom, y + radius) - top}
        fill={`url(#${id})`}
      />
    </>
  )
}
