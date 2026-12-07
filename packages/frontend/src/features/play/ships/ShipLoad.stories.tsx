import type { LoadOrder } from "@api-types"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { ShipIdSchema } from "shared/domain/world/ships/Ship.ts"
import { LocatedItemSchema } from "shared/domain/world/warehouse.ts"
import { LoadPanel } from "./ShipLoad.tsx"
const producer = createPlayerStub()
const a = LocatedItemSchema.parse({
  id: "M-atlas-2-5-1",
  producerPlayerId: producer.id,
  originPlanetId: "atlas",
  producedTurn: 5,
  originSite: 1,
  location: { kind: "warehouse", planetId: "atlas" },
  ownerPlayerId: producer.id,
  haulHistory: [],
  type: "METAL",
  mass: 1,
})
const options = [
  { item: a, producer: producer.alias },
  { item: LocatedItemSchema.parse({ ...a, id: "M-atlas-2-5-2", ownerPlayerId: null }), producer: producer.alias },
]
const meta = {
  title: "Application/Load cargo",
  component: LoadPanel,
  args: {
    name: "Transport T-01",
    capacity: 4,
    used: 0,
    options,
    open: true,
    pending: false,
    submit: (): void => {},
    cancel: (): void => {},
  },
} satisfies Meta<typeof LoadPanel>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = { render: () => <Planning /> }
function Planning(): ReactElement {
  const [order, setOrder] = useState<LoadOrder>()
  return (
    <LoadPanel
      key={order?.id ?? "draft"}
      {...meta.args}
      order={order}
      submit={(ids) => {
        setOrder({
          id: crypto.randomUUID(),
          shipId: ShipIdSchema.parse("T-01"),
          planetId: a.originPlanetId,
          itemIds: ids,
        })
      }}
      cancel={() => {
        setOrder(undefined)
      }}
    />
  )
}
