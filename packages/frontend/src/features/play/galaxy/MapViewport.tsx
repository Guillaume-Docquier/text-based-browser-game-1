import type { PropsWithChildren, ReactElement } from "react"
import type { useMapPanZoom } from "./useMapPanZoom.ts"

export type MapCamera = ReturnType<typeof useMapPanZoom>

export function MapViewport({
  label,
  viewBox,
  panZoom,
  onDeselect,
  background,
  children,
}: PropsWithChildren<{
  label: string
  viewBox: string
  panZoom: MapCamera
  onDeselect: () => void
  background: ReactElement
}>): ReactElement {
  return (
    <svg
      ref={panZoom.viewportRef}
      aria-label={label}
      aria-busy={panZoom.isCentering}
      role="group"
      viewBox={viewBox}
      className={`size-full touch-none bg-[#03050a] select-none ${panZoom.isPanning ? "cursor-grabbing" : "cursor-grab"} ${
        panZoom.isCentering ? "pointer-events-none" : ""
      }`}
      onPointerCancel={panZoom.onPointerCancel}
      onPointerDown={panZoom.onPointerDown}
      onPointerMove={panZoom.onPointerMove}
      onPointerUp={(event) => {
        if (!panZoom.isPanning && event.target === event.currentTarget && event.button === 0) {
          onDeselect()
        }
        panZoom.onPointerUp(event)
      }}
    >
      <g aria-hidden="true" pointerEvents="none">
        {background}
      </g>
      <MapLayer camera={panZoom} onTransitionEnd={panZoom.onTransformTransitionEnd}>
        {children}
      </MapLayer>
    </svg>
  )
}

export function MapLayer({
  camera,
  transform = camera.transform,
  onTransitionEnd,
  children,
}: PropsWithChildren<{
  camera: MapCamera
  transform?: string
  onTransitionEnd?: MapCamera["onTransformTransitionEnd"]
}>): ReactElement {
  return (
    <g
      transform={transform}
      className={camera.isCentering ? "transition-transform ease-in-out" : undefined}
      style={camera.isCentering ? { transitionDuration: `${camera.centeringDurationMs}ms` } : undefined}
      onTransitionEnd={onTransitionEnd}
    >
      {children}
    </g>
  )
}
