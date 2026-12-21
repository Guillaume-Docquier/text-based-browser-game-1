import { createContext, type PropsWithChildren, type ReactElement, useContext, useEffect, useId, useState } from "react"
import { type MapCamera, MapLayer } from "./MapViewport.tsx"
import { BACKGROUND, type StarTexture, type TileSize, useStarTexture } from "./useStarTexture.ts"

const SharedTexture = createContext<{ texture: StarTexture | undefined; setSize: (size: TileSize) => void } | undefined>(undefined)

// INTENT: The Galaxy stays mounted behind the Star System. Both maps can use the same tile.
export function StarTextureProvider({ children }: PropsWithChildren): ReactElement {
  const [size, setSize] = useState<TileSize>()
  const texture = useStarTexture(size)
  return <SharedTexture.Provider value={{ texture, setSize }}>{children}</SharedTexture.Provider>
}

function useStarTile(width: number, height: number): StarTexture | undefined {
  const shared = useContext(SharedTexture)
  const setSize = shared?.setSize
  useEffect(() => {
    if (width > 0 && height > 0) {
      setSize?.({ width, height })
    }
  }, [width, height, setSize])

  const local = useStarTexture(shared === undefined ? { width, height } : undefined)
  return shared?.texture ?? local
}

export function StarBitmap({ camera, visible }: { camera: MapCamera; visible: boolean }): ReactElement | null {
  const { viewport, pixelsPerUnit, pan } = camera
  const width = viewport.width * pixelsPerUnit
  const height = viewport.height * pixelsPerUnit
  const texture = useStarTile(Math.ceil(Math.round(width) / 2), Math.ceil(Math.round(height) / 2))
  const id = useId()
  if (!visible || width === 0 || height === 0) {
    return null
  }
  if (texture === undefined) {
    return <rect {...viewport} fill={BACKGROUND} />
  }

  const { url, width: tileWidth, height: tileHeight } = texture
  const x = pan.x * pixelsPerUnit
  const y = pan.y * pixelsPerUnit
  // CONSTRAINT: A centering transition can move the sky by half a viewport before the map comes to rest.
  const margin = camera.isCentering ? 0.5 : 0
  return (
    <g transform={`translate(${viewport.x} ${viewport.y}) scale(${1 / pixelsPerUnit})`}>
      <defs>
        <pattern id={id} width={tileWidth} height={tileHeight} patternUnits="userSpaceOnUse">
          <image href={url} width={tileWidth} height={tileHeight} />
        </pattern>
      </defs>
      <MapLayer camera={camera} transform={`translate(${x} ${y})`}>
        <rect
          x={-x - width * margin}
          y={-y - height * margin}
          width={width * (1 + 2 * margin)}
          height={height * (1 + 2 * margin)}
          fill={`url(#${id})`}
        />
      </MapLayer>
    </g>
  )
}
