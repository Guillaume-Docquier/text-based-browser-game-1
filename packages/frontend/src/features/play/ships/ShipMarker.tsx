import type { ReactElement } from "react"
import type { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { SHIP_PRESENTATION } from "./shipPresentation.ts"

type MarkerProps = {
  angle?: number | undefined
  size: number
  color: string
  own: boolean
  selected?: boolean
  highlighted?: boolean
} & ({ kind: "ship"; shipType: ShipType } | { kind: "group"; count: number })

export function ShipMarker(props: MarkerProps): ReactElement {
  const { size, color, own, selected = false, highlighted = false } = props
  const background = `contrast-color(${color})`
  const symbolColor = selected ? background : color
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 50 50" className="shrink-0 overflow-visible">
      <path
        transform={`rotate(${props.angle ?? 0} 25 25)`}
        d="M25 2 L46 48 L25 39 L4 48 Z"
        fill={selected ? color : background}
        stroke={color}
        strokeWidth={highlighted || selected ? 3.5 : 2}
        strokeDasharray={own ? undefined : "5 3"}
        strokeLinejoin="round"
        className="group-focus-visible/ship:stroke-white"
        style={{ filter: `drop-shadow(0 0 1px ${background})` }}
      />
      <MarkerContent {...props} color={symbolColor} />
    </svg>
  )
}

function MarkerContent(props: MarkerProps): ReactElement {
  if (props.kind === "ship") {
    const { Icon } = SHIP_PRESENTATION[props.shipType]
    return <Icon x={16} y={props.angle === undefined ? 20 : 16} size={18} color={props.color} strokeWidth={2.5} />
  }
  return (
    <text x="25" y="35" fill={props.color} textAnchor="middle" fontSize={props.count < 10 ? 21 : 16} fontWeight="700">
      {props.count}
    </text>
  )
}
