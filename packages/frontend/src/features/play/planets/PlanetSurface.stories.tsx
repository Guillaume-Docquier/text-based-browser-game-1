import type { PrivatePlanningState } from "@api-types"
import { Assert } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { OrderIdSchema, type Order } from "shared/domain/orders/Order.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createLocatedMetalStub } from "shared/domain/world/warehouse.stub.ts"
import oceanicArt from "@/assets/planets/oceanic-small.png"
import { observedPlanetStub } from "../observation.stub.ts"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { PlayGameContextProvider, usePlayGameContext } from "../PlayContext.tsx"
import { PlanetSurface } from "./PlanetSurface.tsx"

const context = createPlayGameContextStub()
const planet = observedPlanetStub({ id: "home", name: "Atlas", area: 9, ownerPlayerId: context.playerView.player.id })
const buildings = [
  createBuildingStub({ id: "00000000-0000-4000-8000-000000000001", planetId: planet.id }),
  createBuildingStub({ id: "00000000-0000-4000-8000-000000000002", planetId: planet.id, type: BuildingType.TRADE_CENTER, site: 1 }),
  createBuildingStub({ id: "00000000-0000-4000-8000-000000000003", planetId: planet.id, type: BuildingType.SHIPYARD, site: 2 }),
  createBuildingStub({ id: "00000000-0000-4000-8000-000000000004", planetId: planet.id, type: BuildingType.REFINERY, site: 4 }),
  createBuildingStub({ id: "00000000-0000-4000-8000-000000000005", planetId: planet.id, type: BuildingType.MINE, site: 5 }),
]
const items = ["one", "two", "three", "four"].map((id) => createLocatedMetalStub(id, planet.id, context.playerView.player.id))
const world = {
  ...context.playerView,
  galaxy: { systems: [{ star: createStarStub(), planets: [planet] }] },
  buildings,
  warehouses: { sun: { items: [] }, colonies: [{ planetId: planet.id, items }] },
}
const meta = {
  title: "Application/Planet Surface",
  component: PlanetSurface,
  decorators: [
    (Story): ReactElement => (
      <div className="@container">
        <div className="grid gap-px bg-border @2xl:grid-cols-[2fr_1fr]">
          <Story />
        </div>
      </div>
    ),
  ],
  args: { planet, artwork: oceanicArt, buildings },
} satisfies Meta<typeof PlanetSurface>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = { render: () => <OwnerPlanning /> }
export const EmptySurface: Story = { args: { buildings: [] } }
export const DraftShipyard: Story = {
  ...Interactive,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Hex 4, Empty" }))
    await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Building to construct" }), "SHIPYARD")
  },
}

function OwnerPlanning(): ReactElement {
  const [orders, setOrders] = useState<PrivatePlanningState["orders"]>([])
  const [mineOutputs, setMineOutputs] = useState<PrivatePlanningState["settings"]["mineOutputs"]>([])
  const [turnEndsAt] = useState(() => new Date(Date.now() + 3_600_000).toISOString())
  const turn = 1
  const scope = { gameId: world.gameId, playerId: world.player.id, turn }
  function submit(payload: Order): void {
    setOrders((accepted) => [...accepted, { id: OrderIdSchema.parse(crypto.randomUUID()), ...scope, payload }])
  }
  return (
    <PlayGameContextProvider
      {...context}
      turnState={{ ...context.turnState, turnEndsAt }}
      playerView={world}
      privatePlanning={{ ...scope, orders, settings: { mineOutputs } }}
    >
      <PlanningSurface
        submit={submit}
        cancel={(id) => {
          setOrders((accepted) => accepted.filter((order) => order.id !== id))
        }}
        setOutput={(value) => {
          setMineOutputs([value])
        }}
      />
    </PlayGameContextProvider>
  )
}

function PlanningSurface({
  submit,
  cancel,
  setOutput,
}: {
  submit: (order: Order) => void
  cancel: (id: string) => void
  setOutput: (setting: PrivatePlanningState["settings"]["mineOutputs"][number]) => void
}): ReactElement {
  const { planning, privatePlanning } = usePlayGameContext()
  Assert.isDefined(planning.turnPlan)
  const editable = { open: true, pending: false, error: undefined, cancel }
  return (
    <PlanetSurface
      {...meta.args}
      projection={planning}
      planning={{ ...editable, turn: 1, rules: planning.turnPlan, submit }}
      mining={{
        ...editable,
        outputs: privatePlanning?.settings.mineOutputs ?? [],
        set: (mineId, output) => {
          setOutput({ mineId, output })
        },
      }}
      refining={{
        ...editable,
        orders: planning.refineOrders,
        players: context.gameDetails.players,
        choicesFor: (buildingId) => {
          const choices = planning.inventoryChoices({ type: "refining", buildingId })
          return {
            metals: items.filter((item) => item.type === "METAL").filter((item) => choices.itemIds.includes(item.id)),
            inputCount: choices.limit,
            outputs: choices.outputs,
          }
        },
        submit: (buildingId, itemIds, output) => {
          submit({ type: "refining", buildingId, itemIds, output })
        },
      }}
    />
  )
}
