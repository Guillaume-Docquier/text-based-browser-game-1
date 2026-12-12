import { Result } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentProps, type ReactElement, useState } from "react"
import { GameId } from "shared/domain/games/GameId.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import type { BuildStructureOrderDetails, ConstructionOrder } from "shared/domain/orders/details/BuildStructureOrderDetails.ts"
import { OrderId } from "shared/domain/orders/OrderId.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { BuildingId } from "shared/domain/world/buildings/BuildingId.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { BuildingTraits } from "shared/game-rules/buildings/BuildingTraits.ts"
import { committedConstructionCost, validateBuildOrder } from "shared/game-rules/buildings/buildOrderRules.ts"
import { fn, within } from "storybook/test"
import { CreditBalance } from "../components/CreditBalance.tsx"
import { PlanetView } from "./PlanetView.tsx"

const planetId = PlanetId.create()
const { id: playerId } = createPlayerStub()
const orderContext = { gameId: GameId.create(1), turn: TurnNumber.create(1), playerId }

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
      id: planetId,
      ownerPlayerId: playerId,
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
        planetId,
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
export const Interactive: Story = {
  render: (args) => <ConstructionStory {...args} />,
}

export const DraftConstruction: Story = {
  render: (args) => <ConstructionStory {...args} />,
  play: async ({ canvas, userEvent, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
    await userEvent.click(canvas.getByRole("combobox", { name: "Building" }))
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole("option", { name: "Trade center" }))
  },
}

export const CommittedConstruction: Story = {
  render: (args) => <ConstructionStory {...args} initialOrders={[exampleOrder]} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
  },
}

export const CapacityUsed: Story = {
  render: (args) => <ConstructionStory {...args} initialOrders={[exampleOrder]} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 4" }))
  },
}

export const LowCredits: Story = {
  render: (args) => <ConstructionStory {...args} credits={6} />,
}

const exampleOrder: ConstructionOrder = {
  ...orderContext,
  id: OrderId.create(),
  type: OrderType.BUILD_STRUCTURE,
  planetId,
  area: AreaNumber.create(3),
  buildingType: BuildingType.TRADE_CENTER,
}

const NO_ORDERS: ConstructionOrder[] = []

function ConstructionStory({
  credits = 100,
  initialOrders = NO_ORDERS,
  ...args
}: ComponentProps<typeof PlanetView> & { credits?: number; initialOrders?: ConstructionOrder[] }): ReactElement {
  const [orders, setOrders] = useState(initialOrders)
  const [choice, setChoice] = useState<BuildStructureOrderDetails>()
  const validation =
    choice === undefined
      ? undefined
      : validateBuildOrder(choice, { playerId, credits, planet: args.planet, buildings: args.buildings, orders })
  const draft = validation !== undefined && Result.isSuccess(validation) ? validation.value : undefined
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="self-end p-4">
        <CreditBalance
          total={credits}
          committed={committedConstructionCost(orders)}
          drafted={draft === undefined ? 0 : BuildingTraits[draft.buildingType].baseCost}
        />
      </div>
      <PlanetView
        {...args}
        construction={{
          orders,
          choice,
          draft,
          canEdit: true,
          isPending: false,
          error: undefined,
          onChoose: setChoice,
          onSubmit: (order) => {
            setOrders([...orders, { ...orderContext, ...order, id: OrderId.create() }])
            setChoice(undefined)
          },
          onCancel: (id) => {
            setOrders(orders.filter((order) => order.id !== id))
          },
        }}
      />
    </div>
  )
}
export const Unclaimed: Story = {
  args: { buildings: [], planet: createPlanetStub({ id: "atlas", name: "Atlas", area: 2, metalDeposit: 0 }), ownerName: undefined },
}

export const CommandCenter: Story = {
  play: async ({ canvas, userEvent }) => {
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
