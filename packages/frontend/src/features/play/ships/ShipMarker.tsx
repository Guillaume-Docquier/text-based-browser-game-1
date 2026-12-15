import { Eye, Flag, Truck } from "lucide-react"
import type { ReactElement } from "react"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"

const symbols = {
  [ShipType.SCOUT]: Eye,
  [ShipType.COLONY]: Flag,
  [ShipType.TRANSPORT]: Truck,
}

type MarkerProps = {
  size: number
  color: string
  own: boolean
  selected?: boolean
  highlighted?: boolean
} & ({ type: ShipType } | { count: number })

export function ShipMarker(props: MarkerProps): ReactElement {
  const { size, color, own, selected = false, highlighted = false } = props
  const background = `contrast-color(${color})`
  const symbolColor = selected ? background : color
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 50 50" className="shrink-0">
      <path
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
  if ("type" in props) {
    const Icon = symbols[props.type]
    return <Icon x={16} y={20} size={18} color={props.color} strokeWidth={2.5} />
  }
  return (
    <text x="25" y="35" fill={props.color} textAnchor="middle" fontSize={props.count < 10 ? 21 : 16} fontWeight="700">
      {props.count}
    </text>
  )
}
