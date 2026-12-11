import type { OrdersForTurn } from "@api-types"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ReactElement, useState } from "react"
import { GameId } from "shared/domain/games/GameId.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { OrderId } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Credits } from "shared/domain/players/Credits.ts"
import { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { within } from "storybook/test"
import { CreditBalance } from "@/features/play/components/CreditBalance.tsx"
import { createPlayGameContextStub } from "@/features/play/PlayContext.stub.ts"
import { PlayGameContextProvider, usePlayGameContext } from "@/features/play/PlayContext.tsx"
import { PlanetView } from "./PlanetView.tsx"

const context = createPlayGameContextStub()
const planet = createPlanetStub({ id: "terra", name: "Terra", area: 9, ownerPlayerId: context.playerView.player.id })
const buildings = [{ id: BuildingId.create(), planetId: planet.id, area: AreaNumber.create(1), type: BuildingType.COMMAND_CENTER }]
const committedOrder = {
  id: OrderId.create(),
  gameId: GameId.create(1),
  turn: TurnNumber.create(1),
  playerId: context.playerView.player.id,
  type: OrderType.BUILD_STRUCTURE,
  planetId: planet.id,
  area: AreaNumber.create(3),
  buildingType: BuildingType.MINE,
}

type ConstructionStoryArgs = { credits: number; ready: boolean; committed: boolean }
const meta = {
  title: "Application/Construction",
  component: PlanetView,
  parameters: { layout: "fullscreen" },
  args: { credits: 100, ready: false, committed: false },
  render: function ConstructionStory({ credits, ready, committed }: ConstructionStoryArgs): ReactElement {
    const [orders, setOrders] = useState<OrdersForTurn["orders"]>(committed ? [committedOrder] : [])
    return (
      <PlayGameContextProvider
        {...context}
        playerView={{
          ...context.playerView,
          player: { ...context.playerView.player, credits: Credits.create(credits) },
          buildings,
          galaxy: { systems: [{ ...createStarSystemStub(), planets: [planet] }] },
        }}
        turnState={{
          ...context.turnState,
          turnEndsAt: "2099-01-01T00:00:00Z",
          readinessByPlayerId: { [context.playerView.player.id]: ready },
        }}
        orders={{ turn: context.playerView.turn, orders }}
      >
        <ConstructionDemo setOrders={setOrders} />
      </PlayGameContextProvider>
    )
  },
} satisfies Omit<Meta<ConstructionStoryArgs>, "component"> & { component: typeof PlanetView }
export default meta
type Story = StoryObj<Omit<typeof meta, "component">>

function ConstructionDemo({ setOrders }: { setOrders: (orders: OrdersForTurn["orders"]) => void }): ReactElement {
  const { playerView, orders, draftOrder, setDraftOrder, draftedCost, committedCost, isCurrentPlayerReady } = usePlayGameContext()
  const currentOrders = orders?.orders ?? []
  return (
    <div className="flex h-screen flex-col">
      <div className="flex justify-end border-b p-4">
        <CreditBalance total={playerView.player.credits} committed={committedCost} drafted={draftedCost} />
      </div>
      <PlanetView
        planet={planet}
        buildings={buildings}
        ownerName="Mira"
        onBack={() => {
          setDraftOrder(undefined)
        }}
        construction={{
          playerId: playerView.player.id,
          credits: playerView.player.credits,
          orders: currentOrders,
          draft: draftOrder,
          canEdit: !isCurrentPlayerReady,
          pending: false,
          error: undefined,
          onDraft: setDraftOrder,
          onSubmit: (order) => {
            setOrders([
              ...currentOrders,
              { ...order, id: OrderId.create(), gameId: playerView.gameId, turn: playerView.turn, playerId: playerView.player.id },
            ])
            setDraftOrder(undefined)
          },
          onCancel: (id) => {
            setOrders(currentOrders.filter((order) => order.id !== id))
          },
        }}
      />
    </div>
  )
}

export const Interactive: Story = {}
export const Draft: Story = {
  play: async ({ canvas, userEvent, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 2" }))
    await userEvent.click(canvas.getByRole("combobox", { name: "Building type" }))
    await userEvent.click(within(canvasElement.ownerDocument.body).getByRole("option", { name: "Refinery" }))
  },
}
export const Committed: Story = {
  args: { committed: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
  },
}
export const CapacityUsed: Story = {
  args: { committed: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 2" }))
  },
}
export const InsufficientCredits: Story = { ...Draft, args: { credits: 6 } }
export const LockedIn: Story = { ...Committed, args: { committed: true, ready: true } }
