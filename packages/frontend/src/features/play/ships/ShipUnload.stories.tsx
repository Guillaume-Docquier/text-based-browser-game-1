import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { createInventoryPlayContextStub } from "../inventoryPlayContext.stub.ts"
import type { UnloadOrder } from "../planPlayerView.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { UnloadPanel } from "./ShipUnload.tsx"
const world = createInventoryPlayContextStub()
const meta = {
  title: "Application/Unload cargo",
  component: UnloadPanel,
  args: {
    shipId: world.shipId,
    shipName: "Transport T-01",
    station: "Atlas · 43:21:10",
    sun: false,
    cargo: world.cargo,
    players: [world.owner],
    open: true,
    pending: false,
    order: undefined,
    submit: (): void => {},
    cancel: (): void => {},
  },
} satisfies Meta<typeof UnloadPanel>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = { render: () => <Planning /> }
function Planning(): ReactElement {
  const [order, setOrder] = useState<UnloadOrder>()
  return (
    <PlayGameContextProvider
      {...world.data}
      privatePlanning={world.snapshot(
        order === undefined
          ? []
          : [{ id: order.id, payload: { type: "unload", shipId: order.shipId, itemIds: order.itemIds, output: order.output } }],
      )}
    >
      <UnloadPanel
        key={order?.id ?? "draft"}
        {...meta.args}
        order={order}
        submit={(itemIds, output) => {
          setOrder({
            id: crypto.randomUUID(),
            shipId: world.shipId,
            itemIds,
            output,
          })
        }}
        cancel={() => {
          setOrder(undefined)
        }}
      />
    </PlayGameContextProvider>
  )
}
