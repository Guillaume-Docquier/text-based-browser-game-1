import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { createInventoryPlayContextStub } from "../inventoryPlayContext.stub.ts"
import type { ReleaseOrder } from "../planPlayerView.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { ReleasePanel } from "./ReleasePanel.tsx"
const world = createInventoryPlayContextStub()
const meta = {
  title: "Application/Release items",
  component: ReleasePanel,
  args: {
    colony: "Atlas · 42:17:10",
    items: world.items,
    planetId: world.planet.id,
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
    <PlayGameContextProvider
      {...world.data}
      privatePlanning={world.snapshot(orders.map(({ id, ...payload }) => ({ id, payload: { type: "release", ...payload } })))}
    >
      <ReleasePanel
        {...meta.args}
        orders={orders}
        submit={(itemIds) => {
          setOrders([...orders, { id: crypto.randomUUID(), planetId: world.planet.id, itemIds }])
        }}
        cancel={(id) => {
          setOrders(orders.filter((order) => order.id !== id))
        }}
      />
    </PlayGameContextProvider>
  )
}
