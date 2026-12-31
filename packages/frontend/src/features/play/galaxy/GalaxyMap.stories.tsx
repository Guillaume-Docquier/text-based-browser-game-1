import type { GalaxyView } from "@api-types"
import { Assert, noop } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ReactElement, useState } from "react"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createGalaxyStub } from "shared/domain/world/Galaxy.stub.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { StarPreset } from "shared/domain/world/stars/StarPreset.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { Button } from "@/components/button.tsx"
import {
  createPlayGameContextStub,
  passingShip,
  unknownStar,
  visibleGalaxy,
  visiblePlanet,
  visibleStar,
  visibleSystem,
} from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { destinations } from "../ships/destinations.ts"
import { stationedShips } from "../ships/stationedShips.ts"
import { GalaxyMap } from "./GalaxyMap.tsx"

const player = createPlayerStub({ alias: "Alice" })
const opponent = createPlayerStub({ alias: "Leo" })
const rival = createPlayerStub()
const terra = createPlanetStub({ name: "Terra", x: 30, y: 40 })
const mars = createPlanetStub({ name: "Mars", coordinates: "00:00:02", x: 30, y: 40 })
const atTerra = NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) })
const home = visibleGalaxy(
  createGalaxyStub({
    systems: [
      createStarSystemStub({
        planets: [terra, mars],
        star: createStarStub({ name: "Sol", preset: StarPreset.SOL, x: 30, y: 40 }),
      }),
    ],
  }),
)
const context = createPlayGameContextStub()
const meta = {
  decorators: [
    (Story): ReactElement => (
      <PlayGameContextProvider {...context}>
        <Story />
      </PlayGameContextProvider>
    ),
  ],
  title: "Application/Galaxy Map",
  component: GalaxyMap,
  args: {
    galaxy: home,
    scans: [{ id: terra.id, x: 30, y: 40, range: 1.5 }],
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
      destinations(home),
    ),
    resetSignal: 0,
    onSelectBody: noop,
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
            onSelectBody={(body) => {
              const choice = destinations(args.galaxy).get(BodyRef.id(body))
              Assert.isDefined(choice)
              setSelection(choice.label)
            }}
          />
        </div>
      </div>
    )
  },
}

const origin = createStarStub({ name: "Lyra", coordinates: "30:00:00", x: 20, y: 70 })
const destination = createStarStub({ name: "Iris", coordinates: "31:00:00", x: 80, y: 25 })
const galaxy = visibleGalaxy(
  createGalaxyStub({ systems: [createStarSystemStub({ star: origin }), createStarSystemStub({ star: destination })] }),
)
const transit = NavigationState.inTransit({
  departureSpeed: 2,
  origin: BodyRef.star({ starId: origin.id }),
  destination: BodyRef.star({ starId: destination.id }),
  turnsTraveled: 15,
  turnsRequired: 38,
})
export const InTransit: Story = {
  ...Interactive,
  args: {
    galaxy,
    scans: [{ id: "transport", x: 44, y: 52, range: 1.5 }],
    stations: stationedShips(
      [
        passingShip(createShipStub({ ownerPlayerId: opponent.id, x: 44, y: 52 }), 90),
        createShipStub({ ownerPlayerId: player.id, x: 44, y: 52, navigation: transit }),
      ],
      [player, opponent],
      player.id,
      destinations(galaxy),
    ),
  },
}

const departing = createShipStub({
  type: ShipType.TRANSPORT,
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
    scans: [{ id: departing.id, x: origin.x, y: origin.y, range: 1.5 }],
    stations: stationedShips(
      [departing],
      [player],
      player.id,
      bodies,
      new Map([[departing.id, { state: "committed", destination: target, order }]]),
    ),
  },
}

const western = createStarStub({ name: "Mira", coordinates: "55:54:00", x: 52.8, y: 54.8 })
const eastern = createStarStub({ name: "Vela", coordinates: "55:58:00", x: 57.2, y: 55.2 })
const unknown = createStarStub({ x: 60, y: 51.5, coordinates: "56:20:00" })
const oldSol = createStarStub({ name: "Sol", preset: StarPreset.SOL, x: 55, y: 50.8 })
const knownOwner = createPlanetStub({ ownerPlayerId: opponent.id, name: "Iris", coordinates: "56:20:01" })
const observed = TurnNumber.create(8)
const colonies = [western, eastern].map((star) =>
  visibleSystem(
    createStarSystemStub({
      star,
      planets: [createPlanetStub({ name: star.name, x: star.x, y: star.y, ownerPlayerId: player.id })],
    }),
    observed,
  ),
)

const starlightGalaxy: GalaxyView = {
  systems: [
    ...colonies,
    { star: unknownStar(unknown), planets: [{ ...visiblePlanet(knownOwner), state: ObservationState.EXPLORED }] },
    { star: { ...visibleStar(oldSol), state: ObservationState.EXPLORED }, planets: [] },
    ...[
      [50, 51],
      [52, 50.5],
      [54, 59],
      [58, 59.5],
      [60, 58],
      [50, 57],
      [56, 50],
    ].map(([x, y]) => ({
      star: unknownStar(createStarStub({ x, y })),
      planets: [],
    })),
    ...[
      [51, 52],
      [56.5, 51],
      [51.3, 58.5],
      [59, 52],
      [56, 59.2],
    ].map(([x, y], i) => ({
      star: { ...visibleStar(createStarStub({ name: `Lumen ${i}`, x, y })), state: ObservationState.EXPLORED },
      planets: [],
    })),
    ...[
      [50.7, 54],
      [52, 56.5],
      [54, 53.3],
      [56, 56.8],
      [58, 53.6],
      [59, 55.8],
    ].map(([x, y], i) => ({
      star: visibleStar(createStarStub({ name: `Nova ${i}`, x, y }), observed),
      planets: [],
    })),
  ],
}
export const Starlight: Story = {
  parameters: { layout: "fullscreen" },
  render: (args) => (
    <div className="h-dvh w-full">
      <GalaxyMap {...args} />
    </div>
  ),
  args: {
    galaxy: starlightGalaxy,
    focus: { point: { x: 550, y: 550 } },
    scans: [western, eastern].map(({ id, x, y }) => ({ id, x, y, range: 7 })),
    stations: stationedShips([], [player, opponent], player.id, destinations(starlightGalaxy)),
  },
}
