import type { XY } from "@guillaume-docquier/tools-ts"
import { type PropsWithChildren, type ReactElement, useId } from "react"
import { type MapCamera, MapLayer } from "./MapViewport.tsx"
import type { ScanSource } from "./scanSources.ts"
import { GALAXY_UNITS_PER_LY, galaxyPosition, SYSTEM_UNITS_PER_LY, systemPosition } from "./shipGeometry.ts"
import { StarField } from "./StarField.tsx"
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

export function Starlight({
  scans,
  bounds,
  camera,
  clipPath,
  star,
  children,
}: PropsWithChildren<{
  scans: readonly ScanSource[]
  bounds: ViewBounds
  camera: MapCamera
  clipPath?: string
  star?: XY
}>): ReactElement | null {
  const id = useId()
  if (scans.length === 0) {
    return null
  }

  const { viewport, pixelsPerUnit } = camera
  const discs = coverage(scans, bounds, pixelsPerUnit * camera.scale, star)
  const inView = discs === "full" || discs.length > 0
  const masked = discs !== "full" || clipPath !== undefined

  // CONSTRAINT: At system scale a scan can span millions of units. Paint the gradient only over the viewport.
  return (
    <>
      {masked && (
        <defs>
          <mask id={id} maskUnits="userSpaceOnUse" {...viewport}>
            <MapLayer camera={camera}>
              <g clipPath={clipPath}>
                {discs === "full" ? (
                  <rect
                    x={bounds.left}
                    y={bounds.top}
                    width={bounds.right - bounds.left}
                    height={bounds.bottom - bounds.top}
                    fill="white"
                  />
                ) : (
                  discs.map((disc) => <Scan key={disc.id} id={`${id}-${disc.id}`} disc={disc} bounds={bounds} />)
                )}
              </g>
            </MapLayer>
          </mask>
        </defs>
      )}
      <g mask={masked ? `url(#${id})` : undefined} display={inView ? undefined : "none"}>
        <StarField camera={camera} galaxy={star === undefined} />
        {children !== undefined && <MapLayer camera={camera}>{children}</MapLayer>}
      </g>
    </>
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
