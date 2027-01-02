import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type PointerEvent,
  type RefObject,
  type TransitionEvent,
} from "react"

type Point = {
  x: number
  y: number
}

type Pan = { viewport: Point; world: Point }

type ViewportTransform = Point & {
  pan: Pan
  scale: number
}

type CenterOnOptions = {
  height?: number
  onCentered?: () => void
}

type PointerMovement = {
  pointerId: number
  previousPoint: Point
  currentPoint: Point
  pointerOrigin: Point
}

type MapGesture =
  | { type: "none" }
  | { type: "pan"; translation: Point }
  | {
      type: "pinch"
      previousCenter: Point
      currentCenter: Point
      scaleFactor: number
    }

const INITIAL_TRANSFORM: ViewportTransform = { x: 0, y: 0, scale: 1, pan: { viewport: { x: 0, y: 0 }, world: { x: 0, y: 0 } } }
const MIN_SCALE = 0.75
const MAX_SCALE = 36
const DRAG_THRESHOLD = 3
const CENTERING_POSITION_EPSILON = 0.001
const MIN_CENTERING_DURATION_MS = 100
const MAX_CENTERING_DURATION_MS = 350
const CENTERING_SPEED_VIEWPORT_UNITS_PER_MS = 2
const CENTERING_FALLBACK_BUFFER_MS = 100

export type ViewBounds = { left: number; right: number; top: number; bottom: number }

function centerTransform(viewportCenter: Point, point: Point, requestedScale: number, pan = INITIAL_TRANSFORM.pan): ViewportTransform {
  const scale = clampScale(requestedScale)
  return { x: viewportCenter.x - point.x * scale, y: viewportCenter.y - point.y * scale, scale, pan }
}

function constrain(transform: ViewportTransform, center: Point, radius: number): ViewportTransform {
  const { scale, x, y } = transform
  const dx = center.x * (1 - scale) - x
  const dy = center.y * (1 - scale) - y
  const length = Math.hypot(dx, dy)
  if (length <= radius * scale) {
    return transform
  }
  const excess = 1 - (radius * scale) / length
  return { ...transform, x: x + dx * excess, y: y + dy * excess }
}

type ViewportSize = {
  width: number
  height: number
  topInset: number
  pixelsPerUnit: number
}

type CameraView = {
  pan: Pan
  bounds: ViewBounds
  visibleBounds: ViewBounds
  viewport: { x: number; y: number; width: number; height: number }
  scale: number
  transform: string
  zoomProgress: number
}

type MapPanZoom = CameraView & {
  centeringDurationMs: number
  isCentering: boolean
  isPanning: boolean
  pixelsPerUnit: number
  centerOn: (point: Point, options?: CenterOnOptions) => void
  onPointerCancel: (event: PointerEvent<SVGSVGElement>) => void
  onPointerDown: (event: PointerEvent<SVGSVGElement>) => void
  onPointerMove: (event: PointerEvent<SVGSVGElement>) => void
  onPointerUp: (event: PointerEvent<SVGSVGElement>) => void
  onTransformTransitionEnd: (event: TransitionEvent<SVGGElement>) => void
  viewportRef: RefObject<SVGSVGElement | null>
}

type MapOptions = {
  initialFocus?: { mode: "scale"; point: Point; scale: number } | { mode: "height"; point: Point; height: number } | undefined
  viewportCenter: Point
  viewSize: number
  fitBelowHud?: boolean
  panRadius?: number
}

export function useMapPanZoom({ resetSignal, ...options }: MapOptions & { resetSignal: number }): MapPanZoom {
  const { viewportCenter, panRadius = Infinity } = options
  const [viewportTransform, setViewportTransform] = useState(INITIAL_TRANSFORM)
  const [lastReset, setLastReset] = useState(resetSignal)
  const { viewportRef, size } = useMapViewport(options, setViewportTransform)
  const [centeringDurationMs, setCenteringDurationMs] = useState(0)
  const [isCentering, setIsCentering] = useState(false)
  const [isPanning, setIsPanning] = useState(false)
  const centeringCompletion = useRef<(() => void) | undefined>(undefined)
  const centeringTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const isCenteringRef = useRef(false)
  const pointers = useRef(new Map<number, Point>())
  const pointerOrigins = useRef(new Map<number, Point>())

  if (lastReset !== resetSignal) {
    setLastReset(resetSignal)
    setCenteringDurationMs(0)
    setIsCentering(false)
    setIsPanning(false)
    setViewportTransform(INITIAL_TRANSFORM)
  }

  useEffect(() => {
    if (resetSignal > 0) {
      centeringCompletion.current = undefined
      isCenteringRef.current = false
      pointers.current.clear()
      pointerOrigins.current.clear()
    }
    return (): void => {
      if (centeringTimer.current !== undefined) {
        clearTimeout(centeringTimer.current)
        centeringTimer.current = undefined
      }
    }
  }, [resetSignal])

  function onPointerDown(event: PointerEvent<SVGSVGElement>): void {
    const point = toSvgPoint({ element: event.currentTarget, clientX: event.clientX, clientY: event.clientY })
    pointers.current.set(event.pointerId, point)
    pointerOrigins.current.set(event.pointerId, point)
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>): void {
    const movement = getPointerMovement({ event, pointers: pointers.current, pointerOrigins: pointerOrigins.current })
    if (movement === undefined) {
      return
    }

    if (!isPanningGesture({ movement, isPanning })) {
      return
    }

    capturePointer(event)
    setIsPanning(true)

    const gesture = updatePointersAndCreateGesture({ pointers: pointers.current, movement })
    setViewportTransform((current) => constrain(applyGesture(current, gesture), viewportCenter, panRadius))
  }

  function onPointerEnd(event: PointerEvent<SVGSVGElement>): void {
    pointers.current.delete(event.pointerId)
    pointerOrigins.current.delete(event.pointerId)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setIsPanning(pointers.current.size > 0)
  }

  function centerOn(point: Point, options: CenterOnOptions = {}): void {
    if (isCenteringRef.current) {
      return
    }

    const scale = options.height === undefined ? viewportTransform.scale : size.height / options.height
    const centeredTransform = centerTransform(viewportCenter, point, scale, viewportTransform.pan)
    const panDistance = distance(viewportTransform, centeredTransform)
    const scaleDistance = Math.abs(viewportTransform.scale - centeredTransform.scale)
    if (panDistance <= CENTERING_POSITION_EPSILON && scaleDistance <= CENTERING_POSITION_EPSILON) {
      options.onCentered?.()
      return
    }

    const durationMs = calculateCenteringDurationMs(panDistance)
    isCenteringRef.current = true
    centeringCompletion.current = options.onCentered
    setCenteringDurationMs(durationMs)
    setIsCentering(true)
    setViewportTransform(centeredTransform)
    centeringTimer.current = setTimeout(finishCentering, durationMs + CENTERING_FALLBACK_BUFFER_MS)
  }

  function onTransformTransitionEnd(event: TransitionEvent<SVGGElement>): void {
    if (event.currentTarget !== event.target || event.propertyName !== "transform") {
      return
    }

    finishCentering()
  }

  function finishCentering(): void {
    if (!isCenteringRef.current) {
      return
    }

    if (centeringTimer.current !== undefined) {
      clearTimeout(centeringTimer.current)
      centeringTimer.current = undefined
    }
    const onCentered = centeringCompletion.current
    centeringCompletion.current = undefined
    isCenteringRef.current = false
    setIsCentering(false)
    onCentered?.()
  }

  return {
    ...cameraView(viewportTransform, viewportCenter, size),
    centeringDurationMs,
    isCentering,
    isPanning,
    pixelsPerUnit: size.pixelsPerUnit,
    centerOn,
    onPointerCancel: onPointerEnd,
    onPointerDown,
    onPointerMove,
    onPointerUp: onPointerEnd,
    onTransformTransitionEnd,
    viewportRef,
  }
}

function useMapViewport(
  { viewportCenter, panRadius = Infinity, viewSize, fitBelowHud = false, initialFocus }: MapOptions,
  setViewportTransform: Dispatch<SetStateAction<ViewportTransform>>,
): { viewportRef: RefObject<SVGSVGElement | null>; size: ViewportSize } {
  const [size, setSize] = useState({ width: viewSize, height: viewSize, topInset: 0, pixelsPerUnit: 1 })
  const viewportRef = useRef<SVGSVGElement>(null)
  const pendingFocus = useRef(initialFocus)

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (viewport === null) {
      return
    }

    const resize = (width: number, height: number): void => {
      const hud = fitBelowHud ? getComputedStyle(viewport).getPropertyValue("--hud") : ""
      const top = hud === "" ? 0 : Number.parseFloat(hud)
      const availableHeight = height - top
      const pixelsPerUnit = Math.min(width, availableHeight) / viewSize
      if (pixelsPerUnit <= 0) {
        return
      }

      const visibleHeight = availableHeight / pixelsPerUnit
      setSize({ width: width / pixelsPerUnit, height: visibleHeight, topInset: top / pixelsPerUnit, pixelsPerUnit })
      const focus = pendingFocus.current
      if (focus !== undefined) {
        const scale = focus.mode === "height" ? visibleHeight / focus.height : focus.scale
        setViewportTransform(centerTransform(viewportCenter, focus.point, scale))
        pendingFocus.current = undefined
      }
    }
    resize(viewport.clientWidth, viewport.clientHeight)
    const observer = new ResizeObserver(([entry]) => {
      resize(entry.contentRect.width, entry.contentRect.height)
    })
    observer.observe(viewport)

    const onWheel = (event: WheelEvent): void => {
      event.preventDefault()
      const point = toSvgPoint({ element: viewport, clientX: event.clientX, clientY: event.clientY })
      const zoomFactor = Math.exp(-event.deltaY * 0.0015)

      setViewportTransform((currentTransform) =>
        constrain(
          zoomAroundPoint({
            currentTransform,
            point,
            requestedScale: currentTransform.scale * zoomFactor,
          }),
          viewportCenter,
          panRadius,
        ),
      )
    }

    viewport.addEventListener("wheel", onWheel, { passive: false })
    return (): void => {
      observer.disconnect()
      viewport.removeEventListener("wheel", onWheel)
    }
  }, [panRadius, viewportCenter, setViewportTransform, viewSize, fitBelowHud])

  return { viewportRef, size }
}

function cameraView(viewportTransform: ViewportTransform, viewportCenter: Point, { width, height, topInset }: ViewportSize): CameraView {
  const { x, y, scale } = viewportTransform
  const visibleBounds = {
    left: (viewportCenter.x - x - width / 2) / scale,
    right: (viewportCenter.x - x + width / 2) / scale,
    top: (viewportCenter.y - y - height / 2) / scale,
    bottom: (viewportCenter.y - y + height / 2) / scale,
  }
  // INTENT: Fit and center below the HUD, but keep drawing behind it when the player pans.
  return {
    viewport: {
      x: viewportCenter.x - width / 2,
      y: viewportCenter.y - height / 2 - topInset,
      width,
      height: height + topInset,
    },
    pan: viewportTransform.pan,
    visibleBounds,
    bounds: { ...visibleBounds, top: visibleBounds.top - topInset / scale },
    scale,
    transform: `translate(${x} ${y}) scale(${scale})`,
    zoomProgress: Math.log(scale / MIN_SCALE) / Math.log(MAX_SCALE / MIN_SCALE),
  }
}

function calculateCenteringDurationMs(panDistance: number): number {
  return Math.round(
    Math.min(MAX_CENTERING_DURATION_MS, Math.max(MIN_CENTERING_DURATION_MS, panDistance / CENTERING_SPEED_VIEWPORT_UNITS_PER_MS)),
  )
}

function getPointerMovement({
  event,
  pointers,
  pointerOrigins,
}: {
  event: PointerEvent<SVGSVGElement>
  pointers: ReadonlyMap<number, Point>
  pointerOrigins: ReadonlyMap<number, Point>
}): PointerMovement | undefined {
  const previousPoint = pointers.get(event.pointerId)
  const pointerOrigin = pointerOrigins.get(event.pointerId)
  if (previousPoint === undefined || pointerOrigin === undefined) {
    return undefined
  }

  return {
    pointerId: event.pointerId,
    previousPoint,
    currentPoint: toSvgPoint({ element: event.currentTarget, clientX: event.clientX, clientY: event.clientY }),
    pointerOrigin,
  }
}

function isPanningGesture({ movement, isPanning }: { movement: PointerMovement; isPanning: boolean }): boolean {
  return isPanning || distance(movement.pointerOrigin, movement.currentPoint) >= DRAG_THRESHOLD
}

function capturePointer(event: PointerEvent<SVGSVGElement>): void {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    return
  }

  event.currentTarget.setPointerCapture(event.pointerId)
}

function updatePointersAndCreateGesture({ pointers, movement }: { pointers: Map<number, Point>; movement: PointerMovement }): MapGesture {
  const previousPointers = Array.from(pointers.values())
  pointers.set(movement.pointerId, movement.currentPoint)

  if (pointers.size === 1) {
    return {
      type: "pan",
      translation: {
        x: movement.currentPoint.x - movement.previousPoint.x,
        y: movement.currentPoint.y - movement.previousPoint.y,
      },
    }
  }

  return createPinchGesture(previousPointers, Array.from(pointers.values()))
}

function createPinchGesture(previousPointers: Point[], currentPointers: Point[]): MapGesture {
  const previousPair = firstTwoPoints(previousPointers)
  const currentPair = firstTwoPoints(currentPointers)
  if (previousPair === undefined || currentPair === undefined) {
    return { type: "none" }
  }

  const previousDistance = distance(...previousPair)
  if (previousDistance === 0) {
    return { type: "none" }
  }

  return {
    type: "pinch",
    previousCenter: midpoint(...previousPair),
    currentCenter: midpoint(...currentPair),
    scaleFactor: distance(...currentPair) / previousDistance,
  }
}

function firstTwoPoints(points: Point[]): [Point, Point] | undefined {
  const [firstPoint, secondPoint] = points
  if (firstPoint === undefined || secondPoint === undefined) {
    return undefined
  }

  return [firstPoint, secondPoint]
}

function panBy(transform: ViewportTransform, dx: number, dy: number): ViewportTransform {
  const { pan, scale } = transform
  return {
    x: transform.x + dx,
    y: transform.y + dy,
    scale,
    pan: {
      viewport: { x: pan.viewport.x + dx, y: pan.viewport.y + dy },
      world: { x: pan.world.x + dx / scale, y: pan.world.y + dy / scale },
    },
  }
}

function applyGesture(currentTransform: ViewportTransform, gesture: MapGesture): ViewportTransform {
  switch (gesture.type) {
    case "none":
      return currentTransform
    case "pan":
      return panBy(currentTransform, gesture.translation.x, gesture.translation.y)
    case "pinch": {
      const { previousCenter, currentCenter, scaleFactor } = gesture
      const zoomed = zoomAroundPoint({ currentTransform, point: previousCenter, requestedScale: currentTransform.scale * scaleFactor })
      return panBy(zoomed, currentCenter.x - previousCenter.x, currentCenter.y - previousCenter.y)
    }
  }
}

function zoomAroundPoint({
  currentTransform,
  point,
  requestedScale,
}: {
  currentTransform: ViewportTransform
  point: Point
  requestedScale: number
}): ViewportTransform {
  const scale = clampScale(requestedScale)
  const worldPoint = {
    x: (point.x - currentTransform.x) / currentTransform.scale,
    y: (point.y - currentTransform.y) / currentTransform.scale,
  }

  return {
    x: point.x - worldPoint.x * scale,
    y: point.y - worldPoint.y * scale,
    scale,
    pan: currentTransform.pan,
  }
}

function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
}

function toSvgPoint({ element, clientX, clientY }: { element: SVGSVGElement; clientX: number; clientY: number }): Point {
  const matrix = element.getScreenCTM()
  if (matrix === null) {
    return { x: clientX, y: clientY }
  }

  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
  return { x: point.x, y: point.y }
}

function midpoint(firstPoint: Point, secondPoint: Point): Point {
  return {
    x: (firstPoint.x + secondPoint.x) / 2,
    y: (firstPoint.y + secondPoint.y) / 2,
  }
}

function distance(firstPoint: Point, secondPoint: Point): number {
  return Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y)
}
