import type { Meta, StoryObj } from "@storybook/react-vite"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { ItemSchema } from "shared/domain/world/Item.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { observedPlanetStub } from "../observation.stub.ts"
import { Stockpiles } from "./Stockpiles.tsx"
const producer = createPlayerStub({ alias: "Nova" })
const source = observedPlanetStub({ id: "atlas", name: "Atlas", coordinates: "42:17:10", ownerPlayerId: producer.id })
const first = ItemSchema.parse({
  id: "M-atlas-2-5-1",
  type: "METAL",
  mass: 1,
  producerPlayerId: producer.id,
  producedTurn: 5,
  originPlanetId: source.id,
  originSite: 1,
  haulHistory: [],
})
const hauler = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002", alias: "Orion" })
const second = ItemSchema.parse({
  ...first,
  id: "M-atlas-2-5-2",
  haulHistory: [
    { turn: 7, playerId: producer.id, distance: 3.2 },
    { turn: 13, playerId: hauler.id, distance: 0.000014 },
  ],
})
const meta = {
  title: "Application/Stockpiles",
  component: Stockpiles,
  args: { dropOff: [first, second], pickup: [], players: [producer, hauler], systems: [{ star: createStarStub(), planets: [source] }] },
} satisfies Meta<typeof Stockpiles>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {}
export const DeliveredMetal: Story = { args: { dropOff: [{ ...second, delivery: { playerId: hauler.id, turn: 14 } }], pickup: undefined } }
const refiner = createPlayerStub({ id: "00000000-0000-4000-8000-000000000003", alias: "Vega" })
const alloy = ItemSchema.parse({
  ...first,
  id: "A-atlas-3-9",
  type: "ALLOY",
  producedTurn: 9,
  originSite: 2,
  haulHistory: [{ turn: 15, playerId: hauler.id, distance: 3 }],
  refinerPlayerId: refiner.id,
  components: [1, 2, 3, 4].map((unit) => ({ ...first, id: "M-atlas-2-5-" + unit })),
  delivery: { playerId: hauler.id, turn: 16 },
})
export const DeliveredAlloy: Story = { args: { dropOff: [alloy], pickup: undefined, players: [producer, refiner, hauler] } }
export const EmptySun: Story = { args: { dropOff: [], pickup: undefined } }
