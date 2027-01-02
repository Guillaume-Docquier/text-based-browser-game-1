import { ArrowRight, Flag, type LucideIcon } from "lucide-react"
import type { ReactElement, ReactNode } from "react"
import { AbilityType } from "shared/domain/world/ships/abilities/AbilityType.ts"
import type { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { ShipMarker } from "./ShipMarker.tsx"
import { SHIP_PRESENTATION } from "./shipPresentation.ts"

const abilities: Record<AbilityType, { name: string; description: string; Icon: LucideIcon }> = {
  [AbilityType.MOVE]: { name: "Move", description: "Travel to a star or planet.", Icon: ArrowRight },
  [AbilityType.CLAIM_PLANET]: { name: "Claim planet", description: "Consume this ship to claim an unowned planet.", Icon: Flag },
}

export function ShipPreview({ type }: { type: ShipType }): ReactElement {
  const { worldView } = usePlayGameContext()
  return (
    <div className="space-y-3 rounded-md border bg-background/50 p-3">
      <div className="flex items-center gap-3">
        <ShipMarker kind="ship" size={34} shipType={type} color={PLAYER_COLOR_HEX[worldView.player.color]} own />
        <h5 className="font-heading text-lg font-semibold">{SHIP_PRESENTATION[type].name}</h5>
      </div>
      <ShipStats type={type} />
      <ShipAbilities type={type} />
    </div>
  )
}

export function ShipStats({ type, mass, occupied = 0 }: { type: ShipType; mass?: ReactNode; occupied?: ReactNode }): ReactElement {
  const { dryMass, thrust, cargoSlots } = ShipTraits[type]
  return (
    <dl className="grid grid-cols-3 divide-x border-y py-2.5 font-medium tabular-nums">
      <div>
        <dt className="text-xs font-normal text-muted-foreground">Mass</dt>
        <dd>{mass ?? dryMass}</dd>
      </div>
      <div className="text-center">
        <dt className="text-xs font-normal text-muted-foreground">Thrust</dt>
        <dd>{thrust}</dd>
      </div>
      <div className="text-right">
        <dt className="text-xs font-normal text-muted-foreground">Cargo</dt>
        <dd>
          {occupied} / {cargoSlots}
        </dd>
      </div>
    </dl>
  )
}

export function ShipAbilities({ type }: { type: ShipType }): ReactElement {
  const traits = ShipTraits[type]
  return (
    <div className="space-y-2">
      <dl className="flex justify-between gap-2">
        <dt>Scan range</dt>
        <dd className="font-medium tabular-nums">{traits.scanRange} LY</dd>
      </dl>
      <ul aria-label="Ship abilities" className="space-y-2">
        {traits.abilities.map((ability) => {
          const { name, description, Icon } = abilities[ability.type]
          return (
            <li key={ability.type}>
              <div className="flex items-center gap-1.5 font-semibold">
                <Icon aria-hidden className="size-4 text-muted-foreground" />
                {name}
              </div>
              <p className="text-muted-foreground">{description}</p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
