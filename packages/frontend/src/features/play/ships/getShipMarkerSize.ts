const MAX_SHIP_MARK_SIZE_PX = 65
const MIN_SHIP_MARK_SIZE_PX = 20
const SHIP_MARK_SIZE_SCALER_PX = MAX_SHIP_MARK_SIZE_PX - MIN_SHIP_MARK_SIZE_PX

export function getShipMarkerSize({
  pixelsPerUnit,
  scale,
  zoomProgress,
}: {
  pixelsPerUnit: number
  scale: number
  zoomProgress: number
}): number {
  const markerPixels = MIN_SHIP_MARK_SIZE_PX + SHIP_MARK_SIZE_SCALER_PX * zoomProgress
  return markerPixels / (pixelsPerUnit * scale)
}
