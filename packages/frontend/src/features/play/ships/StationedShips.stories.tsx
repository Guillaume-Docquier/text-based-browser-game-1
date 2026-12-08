import type { PlayerView } from "@api-types"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { BuildingIdSchema } from "shared/domain/world/buildings/Building.ts"
import { ShipIdSchema, ShipType } from "shared/domain/world/ships/Ship.ts"
import { LocatedItemSchema } from "shared/domain/world/warehouse.ts"
import { inspectShip } from "shared/game-rules/shipDefinitions.ts"
import { observedPlanetStub } from "../observation.stub.ts"
import { StationedShips } from "./StationedShips.tsx"

const owner = createPlayerStub()
const guest = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002", alias: "Bob" })
const planet = observedPlanetStub({ id: "haven", name: "Haven", coordinates: "44:19:10", ownerPlayerId: owner.id })
const transport: PlayerView["ships"][number] = {
  id: ShipIdSchema.parse("T-01"),
  ...inspectShip(ShipType.TRANSPORT, []),
  planetId: planet.id,
  ownerPlayerId: owner.id,
  position: null,
  starId: null,
  trip: null,
  cargo: [],
}
const visitor: PlayerView["ships"][number] = { ...transport, id: ShipIdSchema.parse("T-010"), ownerPlayerId: guest.id }
const colonyShip = { ...transport, id: ShipIdSchema.parse("C-01"), ...inspectShip(ShipType.COLONY_SHIP, []) }
const loadedScout = {
  id: ShipIdSchema.parse("S-01"),
  cargo: [
    LocatedItemSchema.parse({
      id: "M-haven-2-3-1",
      type: "METAL",
      mass: 1,
      producedTurn: 3,
      originPlanetId: planet.id,
      originSite: 1,
      location: { kind: "cargo", shipId: "S-01" },
      ownerPlayerId: owner.id,
      haulHistory: [],
      producerPlayerId: owner.id,
    }),
  ],
  planetId: planet.id,
  starId: null,
  ownerPlayerId: owner.id,
  ...inspectShip(ShipType.SCOUT, [1]),
}
const meta = {
  title: "Application/Stationed Ships",
  component: StationedShips,
  args: { body: { kind: "planet", ...planet }, players: [owner, guest], ships: [transport, visitor, loadedScout, colonyShip] },
} satisfies Meta<typeof StationedShips>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Transport T-01$/ }))
    await canvas.findByText(owner.alias)
    await userEvent.click(canvas.getByRole("button", { name: /^Transport T-010$/ }))
    await canvas.findByText(guest.alias)
    await userEvent.click(canvas.getByRole("button", { name: "Scout S-01" }))
    await canvas.findByText("3.58 LY/turn")
    await canvas.findByText("1 slot occupied")
    await userEvent.click(canvas.getByRole("button", { name: "Colony ship C-01" }))
    await canvas.findByText("0 slots")
    await canvas.findByText("Empty")
  },
}

export const FirstLaunch: Story = {
  args: {
    ships: [],
    launches: [
      {
        type: "launchShip",
        planetId: planet.id,
        buildingId: BuildingIdSchema.parse("00000000-0000-4000-8000-000000000013"),
        playerId: owner.id,
        shipType: "SCOUT",
        status: "Planned",
      },
    ],
  },
}
