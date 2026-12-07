import type { PrivatePlanningState } from "@api-types"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState, type ReactElement } from "react"
import { availableCredits } from "shared/domain/games/credits.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { ConstructionOrderIdSchema, CONSTRUCTION_COST, type ConstructionOrder } from "shared/domain/world/buildings/ConstructionOrder.ts"
import { SHIPBUILD_COST, type ShipbuildOrder } from "shared/domain/world/buildings/ShipbuildOrder.ts"
import { ItemSchema } from "shared/domain/world/Item.ts"
import { ALLOY_RECIPE } from "shared/domain/world/refiningRecipe.ts"
import oceanicArt from "@/assets/planets/oceanic-small.png"
import { observedPlanetStub } from "../observation.stub.ts"
import type { RefineOrder } from "../planPlayerView.ts"
import { PlanetSurface } from "./PlanetSurface.tsx"

const planet = observedPlanetStub({ id: "home", name: "Atlas", area: 9 })
const meta = {
  title: "Application/Planet Surface",
  component: PlanetSurface,
  args: {
    planet,
    artwork: oceanicArt,
    buildings: [
      createBuildingStub({ planetId: planet.id }),
      createBuildingStub({ planetId: planet.id, type: BuildingType.TRADE_CENTER, site: 1 }),
      createBuildingStub({ planetId: planet.id, type: BuildingType.SHIPYARD, site: 2 }),
      createBuildingStub({ planetId: planet.id, type: BuildingType.REFINERY, site: 4 }),
      createBuildingStub({ planetId: planet.id, type: BuildingType.MINE, site: 5 }),
    ],
  },
} satisfies Meta<typeof PlanetSurface>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = { render: () => <OwnerPlanning /> }
export const EmptySurface: Story = { args: { buildings: [] } }

function OwnerPlanning(): ReactElement {
  const [refining, setRefining] = useState<RefineOrder[]>([])
  const [outputs, setOutputs] = useState<PrivatePlanningState["settings"]["mineOutputs"]>([])
  const [owner] = useState(() => createPlayerStub())
  const [shipbuilds, setShipbuilds] = useState<ShipbuildOrder[]>([])
  const [orders, setOrders] = useState<ConstructionOrder[]>([])
  return (
    <PlanetSurface
      {...meta.args}
      planet={{ ...planet, ownerPlayerId: owner.id }}
      refining={{
        players: [owner],
        choicesFor: () => ({
          inputCount: ALLOY_RECIPE.inputCount,
          outputs: ["owner", "public"],
          metals: Array.from({ length: ALLOY_RECIPE.inputCount }, (_, i) =>
            ItemSchema.parse({
              type: "METAL",
              id: "example-" + i,
              mass: 1,
              producerPlayerId: owner.id,
              originSite: 5,
              originPlanetId: planet.id,
              producedTurn: 1,
              haulHistory: [],
            }),
          ).filter((i) => i.type === "METAL"),
        }),
        orders: refining,
        open: true,
        pending: false,
        error: undefined,
        submit: (refineryId, itemIds, output) => {
          setRefining([{ id: crypto.randomUUID(), buildingId: refineryId, itemIds, output }])
        },
        cancel: () => {
          setRefining([])
        },
      }}
      mining={{
        outputs,
        open: true,
        pending: false,
        error: undefined,
        set: (mineId, output) => {
          setOutputs([{ mineId, output }])
        },
      }}
      shipbuilding={{
        orders: shipbuilds,
        available: availableCredits(100, [...orders, ...shipbuilds]),
        open: true,
        pending: false,
        error: undefined,
        submit: (yardId, type) => {
          setShipbuilds([{ id: "00000000-0000-4000-8000-000000000003", yardId, planetId: planet.id, type, cost: SHIPBUILD_COST[type] }])
        },
        cancel: () => {
          setShipbuilds([])
        },
      }}
      planning={{
        turn: 1,
        playerId: owner.id,
        available: availableCredits(100, [...orders, ...shipbuilds]),
        open: true,
        pending: false,
        error: undefined,
        orders,
        submit: (site, type) => {
          setOrders([
            {
              id: ConstructionOrderIdSchema.parse("00000000-0000-4000-8000-000000000002"),
              type,
              planetId: planet.id,
              site,
              cost: CONSTRUCTION_COST[type],
            },
          ])
        },
        cancel: () => {
          setOrders([])
        },
      }}
    />
  )
}
