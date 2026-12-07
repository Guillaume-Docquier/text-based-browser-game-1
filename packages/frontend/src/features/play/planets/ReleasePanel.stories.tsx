import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { ItemSchema } from "shared/domain/world/Item.ts"
import type { ReleaseOrder } from "../planPlayerView.ts"
import { ReleasePanel } from "./ReleasePanel.tsx"
const producer = createPlayerStub()
const item = ItemSchema.parse({
  id: "M-atlas-2-5-1",
  type: "METAL",
  mass: 1,
  producerPlayerId: producer.id,
  producedTurn: 5,
  originPlanetId: "atlas",
  originSite: 1,
  haulHistory: [],
})
const second = ItemSchema.parse({ ...item, id: "M-atlas-2-5-2" })
const meta = {
  title: "Application/Release items",
  component: ReleasePanel,
  args: {
    colony: "Atlas · 42:17:10",
    items: [item, second],
    eligibleItemIds: [item.id, second.id],
    open: true,
    pending: false,
    orders: [],
    submit: (): void => {},
    cancel: (): void => {},
  },
} satisfies Meta<typeof ReleasePanel>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = { render: () => <OwnerPanel /> }
function OwnerPanel(): ReactElement {
  const [orders, setOrders] = useState<ReleaseOrder[]>([])
  return (
    <ReleasePanel
      {...meta.args}
      eligibleItemIds={meta.args.eligibleItemIds.filter((id) => !orders.some((order) => order.itemIds.includes(id)))}
      orders={orders}
      submit={(itemIds, onSuccess) => {
        setOrders([...orders, { id: crypto.randomUUID(), planetId: item.originPlanetId, itemIds }])
        onSuccess()
      }}
      cancel={(id) => {
        setOrders(orders.filter((order) => order.id !== id))
      }}
    />
  )
}
