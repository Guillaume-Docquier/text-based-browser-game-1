import type { PropsWithChildren, ReactElement } from "react"
import type { useMapPanZoom } from "./useMapPanZoom.ts"

export type MapCamera = ReturnType<typeof useMapPanZoom>

export function MapViewport({
  label,
  viewBox,
  panZoom,
  onDeselect,
  children,
}: PropsWithChildren<{
  label: string
  viewBox: string
  panZoom: MapCamera
  onDeselect: () => void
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
      <g
        transform={panZoom.transform}
        className={panZoom.isCentering ? "transition-transform ease-in-out" : undefined}
        style={panZoom.isCentering ? { transitionDuration: `${panZoom.centeringDurationMs}ms` } : undefined}
        onTransitionEnd={panZoom.onTransformTransitionEnd}
      >
        {children}
      </g>
    </svg>
  )
}
