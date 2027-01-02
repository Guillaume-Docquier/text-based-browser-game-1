import { ArrowRight, Box, Flag, Flame, Radar, Weight } from "lucide-react"
import type { ReactElement } from "react"
import { AbilityType } from "shared/domain/world/ships/abilities/AbilityType.ts"
import type { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { ShipRules } from "shared/game-rules/ships/ShipRules.ts"
import { ShipTraits } from "shared/game-rules/ships/ShipTraits.ts"
import { PLAYER_COLOR_HEX } from "@/lib/playerColorHex.ts"
import type { InventoryPlan } from "../cargo/InventoryPlan.ts"
import { TraitRow } from "../components/TraitRow.tsx"
import { orderStyle } from "../orders/orderStyle.ts"
import { usePlayGameContext } from "../PlayContext.tsx"
import { ShipMarker } from "./ShipMarker.tsx"
import { SHIP_PRESENTATION } from "./shipPresentation.ts"
import type { ShipEntry } from "./stationedShips.ts"

export function ShipHeader({ type, entry, selectable = false }: { type: ShipType; entry?: ShipEntry; selectable?: boolean }): ReactElement {
  const { worldView } = usePlayGameContext()
  const { name, description } = SHIP_PRESENTATION[type]
  const Container = selectable ? "span" : "div"
  const Name = selectable ? "span" : "h2"
  const subtitle = entry === undefined ? description : entry.own ? "You" : entry.ownerName
  return (
    <Container className="flex min-w-0 items-center gap-3 px-1.5 py-0.5 text-left whitespace-normal [&>svg]:size-[42px]! [&_svg_svg]:size-[18px]!">
      <ShipMarker
        kind="ship"
        size={42}
        shipType={type}
        color={entry?.color ?? PLAYER_COLOR_HEX[worldView.player.color]}
        own={entry?.own ?? true}
      />
      <Container className="min-w-0 wrap-anywhere">
        <Name className="block font-heading text-[19px] leading-6 font-semibold">{name}</Name>
        <span className="block text-sm leading-[19px] font-normal text-muted-foreground">{subtitle}</span>
      </Container>
    </Container>
  )
}

export function ShipStats({ type, cargo }: { type: ShipType; cargo?: InventoryPlan }): ReactElement {
  const { thrust, cargoSlots, scanRange, abilities } = ShipTraits[type]
  const ship = { type }
  const load = cargo?.projected ?? []
  const mass = ShipRules.totalMass(ship, load)
  const speed = Number(ShipRules.shipSpeed(ship, load).toFixed(2))
  const changed = cargo !== undefined && mass !== ShipRules.totalMass(ship, cargo.actual)
  const color = changed ? orderStyle.committed.color : undefined
  return (
    <div className="space-y-1.5 border-t pt-2.5">
      <TraitRow icon={Weight} label="Weight" value={<span style={{ color }}>{mass}</span>} />
      <TraitRow icon={Flame} label="Thrust" value={thrust} />
      <TraitRow icon={Box} label="Cargo space" value={<CargoSpace slots={cargoSlots} cargo={cargo} />} />
      <TraitRow icon={Radar} label="Scan range" value={scanRange + " LY"} />
      {abilities.map(({ type: ability }) => (
        <ShipAbilityRow key={ability} ability={ability} speed={speed} color={color} />
      ))}
    </div>
  )
}

function CargoSpace({ slots, cargo }: { slots: number; cargo: InventoryPlan | undefined }): ReactElement {
  if (cargo === undefined || slots === 0) {
    return <>{slots}</>
  }
  const color = cargo.occupied !== cargo.actual.length ? orderStyle.committed.color : undefined
  return (
    <>
      <span style={{ color }}>{cargo.occupied}</span> / {slots}
    </>
  )
}

function ShipAbilityRow({ ability, speed, color }: { ability: AbilityType; speed: number; color: string | undefined }): ReactElement {
  switch (ability) {
    case AbilityType.MOVE:
      return <TraitRow icon={ArrowRight} label="Move" value={<span style={{ color }}>{speed} LY/turn</span>} />
    case AbilityType.CLAIM_PLANET:
      return (
        <TraitRow icon={Flag} label="Claim planet" value={<span className="font-normal text-muted-foreground">Consumes this ship</span>} />
      )
  }
}
