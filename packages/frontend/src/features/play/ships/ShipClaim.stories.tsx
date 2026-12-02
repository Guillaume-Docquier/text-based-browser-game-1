import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { PlanetIdSchema } from "shared/domain/world/planets/PlanetId.ts"
import type { ClaimOrder } from "shared/domain/world/ships/ClaimOrder.ts"
import { ShipIdSchema, ShipType } from "shared/domain/world/ships/Ship.ts"
import { ClaimPanel } from "./ShipClaim.tsx"
const ship = { id: ShipIdSchema.parse("C-1-3-1"), type: ShipType.COLONY_SHIP }
const planet = { id: PlanetIdSchema.parse("atlas"), name: "Atlas", coordinates: "42:73:15" }
const plan: ClaimOrder = { id: "00000000-0000-4000-8000-000000000001", shipId: ship.id, planetId: planet.id }
const meta = {
  title: "Application/Planet Claim",
  component: ClaimPanel,
  args: {
    ship,
    planet,
    order: undefined,
    reserved: false,
    open: true,
    pending: false,
    error: undefined,
    submit: (): void => {},
    cancel: (): void => {},
  },
} satisfies Meta<typeof ClaimPanel>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = { render: () => <Planning /> }
export const Submitted: Story = { args: { order: plan } }
function Planning(): ReactElement {
  const [order, setOrder] = useState<ClaimOrder>()
  return (
    <ClaimPanel
      {...meta.args}
      order={order}
      submit={() => {
        setOrder(plan)
      }}
      cancel={() => {
        setOrder(undefined)
      }}
    />
  )
}
