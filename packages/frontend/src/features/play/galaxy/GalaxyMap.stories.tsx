import { Assert, noop } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createGalaxyStub } from "shared/domain/world/Galaxy.stub.ts"
import { GalaxySchema } from "shared/domain/world/Galaxy.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { StarPreset } from "shared/domain/world/stars/StarPreset.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { Button } from "@/components/button.tsx"
import { destinations } from "../ships/destinations.ts"
import { stationedShips } from "../ships/stationedShips.ts"
import { GalaxyMap } from "./GalaxyMap.tsx"

const player = createPlayerStub()
const opponent = createPlayerStub()
const rival = createPlayerStub()
const terra = createPlanetStub({ id: "00000000-0000-4000-8000-000000000002", name: "Terra" })
const mars = createPlanetStub({ id: "00000000-0000-4000-8000-000000000003", name: "Mars" })
const atTerra = NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) })
const meta = {
  title: "Application/Galaxy Map",
  component: GalaxyMap,
  args: {
    galaxy: GalaxySchema.parse(
      createGalaxyStub({
        systems: [
          createStarSystemStub({
            planets: [terra, mars],
            star: createStarStub({ id: "00000000-0000-4000-8000-000000000001", name: "Sol", preset: StarPreset.SOL, x: 30, y: 40 }),
          }),
        ],
      }),
    ),
    currentPlayerId: player.id,
    stations: stationedShips(
      [
        createShipStub({ ownerPlayerId: player.id, navigation: atTerra }),
        createShipStub({ ownerPlayerId: opponent.id, navigation: atTerra }),
        createShipStub({
          ownerPlayerId: rival.id,
          navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: mars.id }) }),
        }),
      ],
      [player, opponent, rival],
      player.id,
    ),
    resetSignal: 0,
    onSelectSystem: noop,
  },
} satisfies Meta<typeof GalaxyMap>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {
  render: function Render(args) {
    const [resetSignal, setResetSignal] = useState(args.resetSignal)
    const [selection, setSelection] = useState("Galaxy")
    return (
      <div>
        <Button
          onClick={() => {
            setResetSignal((value) => value + 1)
          }}
        >
          Reset view
        </Button>
        <output aria-label="Selection" className="ml-4">
          {selection}
        </output>
        <div style={{ width: 600, height: 600 }}>
          <GalaxyMap
            {...args}
            resetSignal={resetSignal}
            onSelectSystem={(system) => {
              setSelection(system.star.name)
            }}
          />
        </div>
      </div>
    )
  },
}

const origin = createStarStub({ name: "Lyra", coordinates: "30:00:00", x: 20, y: 70 })
const destination = createStarStub({ name: "Iris", coordinates: "31:00:00", x: 80, y: 25 })
const galaxy = GalaxySchema.parse(
  createGalaxyStub({ systems: [createStarSystemStub({ star: origin }), createStarSystemStub({ star: destination })] }),
)
const transit = NavigationState.inTransit({
  origin: BodyRef.star({ starId: origin.id }),
  destination: BodyRef.star({ starId: destination.id }),
  turnsTraveled: 15,
  turnsRequired: 38,
})
export const InTransit: Story = {
  ...Interactive,
  args: {
    galaxy,
    stations: stationedShips(
      [
        createShipStub({ ownerPlayerId: player.id, x: 44, y: 52, navigation: transit }),
        createShipStub({ ownerPlayerId: opponent.id, x: 44, y: 52, navigation: transit }),
      ],
      [player, opponent],
      player.id,
      destinations(galaxy),
    ),
  },
}

const departing = createShipStub({
  ownerPlayerId: player.id,
  x: origin.x,
  y: origin.y,
  navigation: NavigationState.stationed({ at: BodyRef.star({ starId: origin.id }) }),
})
const bodies = destinations(galaxy)
const target = bodies.get(destination.id)
Assert.isDefined(target)
const order = createMoveShipOrderStub({ shipId: departing.id, playerId: player.id, destination: target.ref, cost: 375 })

export const CommittedMove: Story = {
  ...Interactive,
  args: {
    galaxy,
    stations: stationedShips(
      [departing],
      [player],
      player.id,
      bodies,
      new Map([[departing.id, { state: "committed", destination: target, order }]]),
    ),
  },
}
