import type { XY } from "@guillaume-docquier/tools-ts"

export const MIN_DISTANCE = 10
export const MAX_DISTANCE = 15

export function galaxyCenter({ width, height }: { width: number; height: number }): XY {
  return { x: width / 2, y: height / 2 }
}

export function radius(point: XY, center: XY): number {
  return Math.hypot(point.x - center.x, point.y - center.y)
}

export function isHomeDistance(point: XY, center: XY): boolean {
  const distance = radius(point, center)
  return distance >= MIN_DISTANCE && distance <= MAX_DISTANCE
}
