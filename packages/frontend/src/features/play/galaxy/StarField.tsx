import { mulberry32Prng, Range, Rng } from "@guillaume-docquier/tools-ts"
import { memo, type ReactElement, useId } from "react"
import { type MapCamera, MapLayer } from "./MapViewport.tsx"

const DISTANT = { name: "distant-stars", depth: 0.08, galaxyPan: 0.95, seed: 706, areaPerStar: 660, diameter: 1, opacity: 0.28 }
const NEAR = { name: "near-stars", depth: 0.32, galaxyPan: 0.9, seed: 707, areaPerStar: 1900, diameter: 1.35, opacity: 0.36 }

type StarLayer = typeof DISTANT

export function StarField({ camera, galaxy }: { camera: MapCamera; galaxy: boolean }): ReactElement {
  const { viewport, pixelsPerUnit } = camera
  return (
    <g transform={`translate(${viewport.x} ${viewport.y}) scale(${1 / pixelsPerUnit})`}>
      <rect width={viewport.width * pixelsPerUnit} height={viewport.height * pixelsPerUnit} fill="#091426" />
      <StarPlane camera={camera} galaxy={galaxy} layer={DISTANT} />
      <StarPlane camera={camera} galaxy={galaxy} layer={NEAR} />
    </g>
  )
}

function StarPlane({ camera, layer, galaxy }: { camera: MapCamera; layer: StarLayer; galaxy: boolean }): ReactElement {
  const id = useId()
  const { viewport, bounds, pixelsPerUnit, scale } = camera
  const width = viewport.width * pixelsPerUnit
  const height = viewport.height * pixelsPerUnit

  // INTENT: Depth is the map distance divided by the star distance. Project both from the same camera position.
  const zoom = 1 / (1 - layer.depth + layer.depth / scale)

  // INTENT: Separate drag from zoom so a later wheel or pinch still zooms around its own anchor.
  function offset(axis: "x" | "y", edge: number): number {
    const distance = viewport[axis] - edge
    if (!galaxy) {
      return distance * layer.depth * pixelsPerUnit
    }

    const { world, viewport: screen } = camera.pan
    const zoomDistance = distance - world[axis]
    const dragDistance = (1 - layer.depth) * screen[axis] + layer.depth * world[axis]
    return (zoomDistance * layer.depth + dragDistance * layer.galaxyPan) * pixelsPerUnit
  }

  const x = offset("x", bounds.left)
  const y = offset("y", bounds.top)
  const margin = camera.isCentering ? 0.5 : 0

  return (
    <>
      <defs>
        <StarTile id={id} width={Math.ceil(width / 2)} height={Math.ceil(height / 2)} layer={layer} />
      </defs>
      <MapLayer camera={camera} transform={`translate(${x * zoom} ${y * zoom}) scale(${zoom})`}>
        <rect
          data-testid={layer.name}
          x={-x - width * margin}
          y={-y - height * margin}
          width={width / zoom + 2 * width * margin}
          height={height / zoom + 2 * height * margin}
          fill={`url(#${id})`}
        />
      </MapLayer>
    </>
  )
}

const StarTile = memo(function StarTile({
  id,
  width,
  height,
  layer,
}: {
  id: string
  width: number
  height: number
  layer: StarLayer
}): ReactElement {
  const rng = Rng.create(mulberry32Prng(layer.seed))
  const horizontal = Range.integer({ min: 1, max: Math.max(1, width - 1) })
  const vertical = Range.integer({ min: 1, max: Math.max(1, height - 1) })
  const count = Math.min(1024, Math.round((width * height) / layer.areaPerStar))
  // INTENT: Round caps turn zero-length strokes into points so each tile needs only one SVG path.
  let stars = ""
  for (let i = 0; i < count; i++) {
    stars += `M${rng.int(horizontal)} ${rng.int(vertical)}h0`
  }

  return (
    <pattern id={id} width={width} height={height} patternUnits="userSpaceOnUse">
      <path d={stars} stroke="#96b1d1" strokeOpacity={layer.opacity} strokeLinecap="round" strokeWidth={layer.diameter} />
    </pattern>
  )
})
