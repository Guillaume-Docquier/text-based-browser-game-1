import { Assert, mulberry32Prng, Range, Rng } from "@guillaume-docquier/tools-ts"
import { useEffect, useState } from "react"

const PATCH_SIZE = 512
const PATCH_COORDINATE = Range.integer({ min: 0, max: PATCH_SIZE - 1 })
const OPACITIES = [0.16, 0.24, 0.32, 0.4]
export const BACKGROUND = "#091426"

function drawPatch(context: CanvasRenderingContext2D, column: number, row: number): void {
  const rng = Rng.create(mulberry32Prng(706 + column * 73_856_093 + row * 19_349_663))
  const count = Math.round(PATCH_SIZE ** 2 / 490)
  for (let i = 0; i < count; i++) {
    const x = column * PATCH_SIZE + rng.int(PATCH_COORDINATE)
    const y = row * PATCH_SIZE + rng.int(PATCH_COORDINATE)
    const bright = i % 11 === 0
    context.globalAlpha = bright ? 0.28 : OPACITIES[i % OPACITIES.length]
    context.beginPath()
    context.arc(x, y, bright ? 0.85 : 0.55, 0, 2 * Math.PI)
    context.fill()
  }
}

export type TileSize = { width: number; height: number }
export type StarTexture = TileSize & { url: string }

export function useStarTexture(size: TileSize | undefined): StarTexture | undefined {
  const { width = 0, height = 0 } = size ?? {}
  const [texture, setTexture] = useState<StarTexture>()
  useEffect(() => {
    if (width === 0 || height === 0) {
      return
    }

    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true })
    Assert.isDefined(context)
    context.fillStyle = BACKGROUND
    context.fillRect(0, 0, width, height)
    context.fillStyle = "#96b1d1"
    for (let row = 0; row * PATCH_SIZE < height; row++) {
      for (let column = 0; column * PATCH_SIZE < width; column++) {
        drawPatch(context, column, row)
      }
    }

    let cancelled = false
    canvas.toBlob((blob) => {
      if (!cancelled && blob !== null) {
        setTexture({ url: URL.createObjectURL(blob), width, height })
      }
    })
    return (): void => {
      cancelled = true
    }
  }, [width, height])

  useEffect(() => {
    if (texture !== undefined) {
      return (): void => {
        URL.revokeObjectURL(texture.url)
      }
    }
  }, [texture])
  return texture
}
