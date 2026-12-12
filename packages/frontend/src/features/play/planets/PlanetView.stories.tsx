import type { OrdersForTurn } from "@api-types"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { OrderId } from "shared/domain/orders/OrderId.ts"
import { Credits } from "shared/domain/players/Credits.ts"
import { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { committedBuildCost } from "shared/game-rules/buildings/construction.ts"
import { fn, within } from "storybook/test"
import { CreditBalance } from "../components/CreditBalance.tsx"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { PlanetView, type PlanetViewProps } from "./PlanetView.tsx"

const {
  playerView: { gameId, turn, player },
} = createPlayGameContextStub()

function ConstructionExample({ total = 100, ...props }: PlanetViewProps & { total?: number }): ReactElement {
  const [orders, setOrders] = useState<OrdersForTurn["orders"]>([])
  const [drafted, setDrafted] = useState(0)
  const committed = committedBuildCost(orders)
  return (
    <div className="flex w-full flex-col">
      <header className="flex justify-end border-b p-3">
        <CreditBalance total={total} committed={committed} drafted={drafted} />
      </header>
      <PlanetView
        {...props}
        construction={{
          orders,
          editable: true,
          pending: false,
          error: undefined,
          player: { ...player, credits: Credits.create(total) },
          onDraftCost: setDrafted,
          submit: (build, onSuccess) => {
            setOrders([...orders, { ...build, id: OrderId.create(), gameId, turn, playerId: player.id }])
            onSuccess()
          },
          cancel: (id) => {
            setOrders(orders.filter((order) => order.id !== id))
          },
        }}
      />
    </div>
  )
}

const meta = {
  title: "Application/PlanetView",
  component: PlanetView,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-screen">
        <Story />
      </div>
    ),
  ],
  args: {
    planet: createPlanetStub({
      id: "terra",
      ownerPlayerId: player.id,
      name: "Terra",
      coordinates: "1:2:1",
      size: PlanetSize.LARGE,
      area: 19,
      metalProduction: 8,
      metalDeposit: 1240,
    }),
    buildings: [
      {
        id: BuildingId.create(),
        planetId: PlanetId.create(),
        area: AreaNumber.create(1),
        type: BuildingType.COMMAND_CENTER,
      },
    ],
    ownerName: "Mira",
    onBack: fn(),
  },
} satisfies Meta<typeof PlanetView>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = { render: (args): ReactElement => <ConstructionExample {...args} /> }
export const Unclaimed: Story = {
  args: { buildings: [], planet: createPlanetStub({ id: "atlas", name: "Atlas", area: 2, metalDeposit: 0 }), ownerName: undefined },
}

export const CommandCenter: Story = {
  play: async ({ canvas, userEvent }): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 1" }))
  },
}

export const TradeCenter: Story = {
  args: {
    buildings: [{ ...meta.args.buildings[0], type: BuildingType.TRADE_CENTER, area: AreaNumber.create(3) }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
  },
}

export const Shipyard: Story = {
  args: {
    buildings: [{ ...meta.args.buildings[0], type: BuildingType.SHIPYARD, area: AreaNumber.create(2) }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 2" }))
  },
}

export const Mine: Story = {
  args: {
    buildings: [{ ...meta.args.buildings[0], type: BuildingType.MINE, area: AreaNumber.create(4) }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 4" }))
  },
}

export const DraftConstruction = {
  render: (args): ReactElement => <ConstructionExample {...args} />,
  play: async ({ canvas, userEvent }): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
    await userEvent.click(canvas.getByRole("combobox", { name: "Building" }))
    await userEvent.click(within(document.body).getByRole("option", { name: "Shipyard" }))
  },
} satisfies Story

export const CommittedConstruction: Story = {
  render: DraftConstruction.render,
  play: async (context) => {
    await DraftConstruction.play(context)
    await context.userEvent.click(context.canvas.getByRole("button", { name: "Submit construction" }))
  },
}

export const InsufficientCredits: Story = {
  render: (args): ReactElement => <ConstructionExample {...args} total={9} />,
  play: DraftConstruction.play,
}
