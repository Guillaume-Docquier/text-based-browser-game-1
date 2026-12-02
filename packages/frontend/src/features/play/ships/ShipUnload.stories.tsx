import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { ItemSchema, Pile } from "shared/domain/world/Item.ts"
import { ShipIdSchema } from "shared/domain/world/ships/Ship.ts"
import type { UnloadOrder } from "shared/domain/world/ships/UnloadOrder.ts"
import { UnloadPanel } from "./ShipUnload.tsx"
const owner = createPlayerStub({ alias: "Nova" })
const a = ItemSchema.parse({
    id: "M-atlas-2-5-1",
    producerPlayerId: owner.id,
    originPlanetId: "atlas",
    producedTurn: 5,
    originSite: 1,
    haulHistory: [],
    type: "METAL",
    mass: 1,
  }),
  b = ItemSchema.parse({ ...a, id: "M-atlas-2-5-2" })
const meta = {
  title: "Application/Unload cargo",
  component: UnloadPanel,
  args: {
    shipName: "Transport T-01",
    station: "Atlas · 43:21:10",
    sun: false,
    cargo: [a, b],
    players: [owner],
    piles: [Pile.DROP_OFF, Pile.PICKUP],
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
    <UnloadPanel
      key={order?.id ?? "draft"}
      {...meta.args}
      order={order}
      submit={(itemIds, pile) => {
        setOrder({
          id: crypto.randomUUID(),
          shipId: ShipIdSchema.parse("T-01"),
          destination: { kind: "planet", id: a.originPlanetId },
          itemIds,
          pile,
        })
      }}
      cancel={() => {
        setOrder(undefined)
      }}
    />
  )
}
