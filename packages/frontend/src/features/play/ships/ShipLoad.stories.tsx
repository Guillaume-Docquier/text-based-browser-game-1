import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { ItemSchema, Pile } from "shared/domain/world/Item.ts"
import type { LoadOrder } from "shared/domain/world/ships/LoadOrder.ts"
import { ShipIdSchema } from "shared/domain/world/ships/Ship.ts"
import { LoadPanel } from "./ShipLoad.tsx"
const producer = createPlayerStub()
const a = ItemSchema.parse({
  id: "M-atlas-2-5-1",
  producerPlayerId: producer.id,
  originPlanetId: "atlas",
  producedTurn: 5,
  originSite: 1,
  haulHistory: [],
  type: "METAL",
  mass: 1,
})
const options = [
  { item: a, pile: Pile.DROP_OFF, producer: producer.alias },
  { item: ItemSchema.parse({ ...a, id: "M-atlas-2-5-2" }), pile: Pile.PICKUP, producer: producer.alias },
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
          items: options.filter((o) => ids.includes(o.item.id)).map((o) => ({ id: o.item.id, pile: o.pile })),
        })
      }}
      cancel={() => {
        setOrder(undefined)
      }}
    />
  )
}
