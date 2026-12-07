import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { createInventoryPlayContextStub } from "../inventoryPlayContext.stub.ts"
import type { LoadOrder } from "../planPlayerView.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { LoadPanel } from "./ShipLoad.tsx"
const world = createInventoryPlayContextStub()
const meta = {
  title: "Application/Load cargo",
  component: LoadPanel,
  args: {
    shipId: world.shipId,
    name: "Transport T-01",
    capacity: 4,
    used: world.cargo.length,
    options: world.items.map((item) => ({ item, producer: world.owner.alias })),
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
    <PlayGameContextProvider
      {...world.data}
      privatePlanning={world.snapshot(
        order === undefined ? [] : [{ id: order.id, payload: { type: "load", shipId: order.shipId, itemIds: order.itemIds } }],
      )}
    >
      <LoadPanel
        key={order?.id ?? "draft"}
        {...meta.args}
        order={order}
        submit={(ids) => {
          setOrder({
            id: crypto.randomUUID(),
            shipId: world.shipId,
            itemIds: ids,
          })
        }}
        cancel={() => {
          setOrder(undefined)
        }}
      />
    </PlayGameContextProvider>
  )
}
