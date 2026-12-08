import type { Meta, StoryObj } from "@storybook/react-vite"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { ShipIdSchema, ShipType } from "shared/domain/world/ships/Ship.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createLocatedMetalStub } from "shared/domain/world/warehouse.stub.ts"
import { LocatedItemSchema } from "shared/domain/world/warehouse.ts"
import { OrderIdSchema } from "shared/game-rules/Order.ts"
import { inspectShip } from "shared/game-rules/shipDefinitions.ts"
import { projectInventory, type InventoryRow } from "../inventoryProjection.ts"
import { observedPlanetStub } from "../observation.stub.ts"
import { planPlayerView } from "../planPlayerView.ts"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { Warehouse } from "./Warehouse.tsx"
const producer = createPlayerStub({ alias: "Nova" })
const source = observedPlanetStub({ id: "atlas", name: "Atlas", coordinates: "42:17:10", ownerPlayerId: producer.id })
const first = LocatedItemSchema.parse({
  id: "M-atlas-2-5-1",
  type: "METAL",
  mass: 1,
  producerPlayerId: producer.id,
  producedTurn: 5,
  originPlanetId: source.id,
  originSite: 1,
  location: { kind: "warehouse", planetId: source.id },
  ownerPlayerId: producer.id,
  haulHistory: [],
})
const hauler = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002", alias: "Orion" })
const second = LocatedItemSchema.parse({
  ...first,
  id: "M-atlas-2-5-2",
  ownerPlayerId: null,
  haulHistory: [
    { turn: 7, playerId: producer.id, distance: 3.2 },
    { turn: 13, playerId: hauler.id, distance: 0.000014 },
  ],
})
const meta = {
  title: "Application/Warehouse",
  component: Warehouse,
  args: {
    rows: [
      { item: first, available: true },
      { item: second, available: false },
    ],
    sun: false,
    players: [producer, hauler],
    systems: [{ star: createStarStub(), planets: [source] }],
  },
} satisfies Meta<typeof Warehouse>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {}
export const TransfersInProgress: Story = {
  args: { rows: transferRows() },
}

function transferRows(): InventoryRow[] {
  const context = createPlayGameContextStub({ galaxy: { systems: meta.args.systems } })
  const transport = {
    id: ShipIdSchema.parse("T-01"),
    ...inspectShip(ShipType.TRANSPORT, []),
    planetId: source.id,
    starId: null,
    trip: null,
    position: null,
    cargo: [],
    ownerPlayerId: producer.id,
  }
  const courierId = ShipIdSchema.parse("T-02")
  const delivery = createLocatedMetalStub("M-atlas-2-5-3", source.id, producer.id, { location: { kind: "cargo", shipId: courierId } })
  const view = {
    ...context.playerView,
    turn: 14,
    player: { ...context.playerView.player, id: producer.id },
    ships: [transport, { ...transport, ...inspectShip(ShipType.TRANSPORT, [1]), id: courierId, cargo: [delivery] }],
    warehouses: { colonies: [{ planetId: source.id, items: [first, second] }], sun: { items: [] } },
  }
  const planning = planPlayerView(view, [
    {
      id: OrderIdSchema.parse("00000000-0000-4000-8000-000000000011"),
      gameId: view.gameId,
      playerId: producer.id,
      turn: view.turn,
      payload: { type: "unload", shipId: courierId, itemIds: [delivery.id], output: "public" },
    },
  ])
  const draft = planning.turnPlan?.previewDraft({ type: "load", shipId: transport.id, itemIds: [second.id] })
  return projectInventory(view, { ...planning, draft }, meta.args.players)({ kind: "warehouse", planetId: source.id })
}
export const DeliveredMetal: Story = {
  args: { rows: [{ item: { ...second, location: { kind: "sun" }, delivery: { playerId: hauler.id, turn: 14 } } }], sun: true },
}
const refiner = createPlayerStub({ id: "00000000-0000-4000-8000-000000000003", alias: "Vega" })
const alloy = LocatedItemSchema.parse({
  ...first,
  id: "A-atlas-3-9",
  type: "ALLOY",
  location: { kind: "sun" },
  ownerPlayerId: null,
  producedTurn: 9,
  originSite: 2,
  haulHistory: [{ turn: 15, playerId: hauler.id, distance: 3 }],
  refinerPlayerId: refiner.id,
  components: [1, 2, 3, 4].map((unit) => ({ ...first, id: "M-atlas-2-5-" + unit })),
  delivery: { playerId: hauler.id, turn: 16 },
})
export const DeliveredAlloy: Story = { args: { rows: [{ item: alloy }], sun: true, players: [producer, refiner, hauler] } }
export const EmptySun: Story = { args: { rows: [], sun: true } }
