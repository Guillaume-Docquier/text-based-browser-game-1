import { Assert, Distance, noop, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ReactElement, useState } from "react"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { createClaimPlanetOrderStub } from "shared/domain/orders/Order.stub.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetBiome } from "shared/domain/world/planets/PlanetBiome.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { createGalaxy } from "shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "shared/galaxy-creation/GalaxyCreationSettings.ts"
import { createSeededRng } from "shared/testing/createSeededRng.ts"
import { Button } from "@/components/button.tsx"
import { starName } from "../../observationLabel.ts"
import {
  createPlayGameContextStub,
  createShipViewStub,
  passingShip,
  unknownPlanet,
  unknownStar,
  visiblePlanet,
  visibleStar,
  visibleSystem,
} from "../../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../../PlayContext.tsx"
import { destinations } from "../../ships/destinations.ts"
import { stationedShips } from "../../ships/stationedShips.ts"
import { StarSystemMap } from "./StarSystemMap.tsx"

const player = createPlayerStub({ alias: "Mira" })
const opponent = createPlayerStub({ alias: "Leo", color: PlayerColor.LIGHT_PINK })
const players = [player, opponent]
const orbit = Distance.in(Distance.create(5, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS)
const terra = createPlanetStub({ name: "Terra", ownerPlayerId: null, coordinates: "5:4:2", x: orbit, y: 0 })
const atTerra = NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) })
const mars = createPlanetStub({
  name: "Mars",
  ownerPlayerId: null,
  biome: PlanetBiome.VOLCANIC,
  x: -orbit * 2,
  y: 0,
})
const system = visibleSystem(
  createStarSystemStub({
    star: createStarStub({ name: "Sol", x: 0, y: 0 }),
    planets: [terra, mars],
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
  title: "Application/Star System Map",
  component: StarSystemMap,
  args: {
    system,
    players,
    turn: TurnNumber.create(1),
    scans: [{ id: terra.id, x: terra.x, y: terra.y, range: 1.5 }],
    stations: stationedShips([], players, player.id, destinations({ systems: [system] })),
    resetSignal: 0,
    onSelectGalaxy: noop,
    onSelectBody: noop,
  },
} satisfies Meta<typeof StarSystemMap>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {
  render: function Render(args) {
    const [resetSignal, setResetSignal] = useState(args.resetSignal)
    const [selection, setSelection] = useState(starName(args.system.star))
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
          <StarSystemMap
            {...args}
            resetSignal={resetSignal}
            onSelectGalaxy={() => {
              setSelection("Galaxy")
            }}
            onSelectBody={(body) => {
              const choice = args.stations.bodies.get(BodyRef.id(body)) ?? destinations({ systems: [args.system] }).get(BodyRef.id(body))
              Assert.isDefined(choice)
              setSelection(choice.label)
            }}
          />
        </div>
      </div>
    )
  },
}

export const Starlight: Story = {
  parameters: { layout: "fullscreen" },
  render: (args) => (
    <div className="h-dvh w-full">
      <StarSystemMap {...args} />
    </div>
  ),
}

export const StationedShips: Story = {
  ...Interactive,
  args: {
    stations: stationedShips(
      [
        createShipViewStub({ ownerPlayerId: player.id, type: ShipType.SCOUT, navigation: atTerra }),
        createShipViewStub({ ownerPlayerId: player.id, type: ShipType.TRANSPORT, navigation: atTerra }),
        createShipViewStub({ ownerPlayerId: opponent.id, type: ShipType.COLONY, navigation: atTerra }),
        createShipViewStub({ ownerPlayerId: player.id, type: ShipType.TRANSPORT, navigation: atTerra }),
      ],
      players,
      player.id,
      destinations({ systems: [system] }),
    ),
  },
}

const terraColony = createShipViewStub({ ownerPlayerId: player.id, type: ShipType.COLONY, navigation: atTerra })
const marsColony = createShipViewStub({
  ownerPlayerId: player.id,
  type: ShipType.COLONY,
  navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: mars.id }) }),
})
export const ClaimPreviews: Story = {
  ...Interactive,
  args: {
    stations: stationedShips(
      [marsColony, terraColony],
      players,
      player.id,
      destinations({ systems: [system] }),
      new Map([
        [marsColony.id, { type: OrderType.CLAIM_PLANET, state: "draft" }],
        [
          terraColony.id,
          {
            type: OrderType.CLAIM_PLANET,
            state: "committed",
            order: createClaimPlanetOrderStub({ shipId: terraColony.id, playerId: player.id }),
          },
        ],
      ]),
    ),
  },
}

export const SolarSystem: Story = {
  ...Interactive,
  args: {
    system: visibleSystem(
      createGalaxy({
        galaxyCreationSettings: { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: 0 },
        playerIds: [],
        rng: createSeededRng(42),
      }).systems[0],
    ),
  },
}

const west = createStarStub({ name: "Lyra", coordinates: "01:10:00", x: -4, y: orbit * 2 })
const east = createStarStub({ name: "Iris", coordinates: "01:18:00", x: 4, y: orbit * 2 })
const passing = NavigationState.inTransit({
  origin: BodyRef.star({ starId: west.id }),
  destination: BodyRef.star({ starId: east.id }),
  turnsTraveled: 2,
  turnsRequired: 4,
})
const boundary = 15 * orbit
const southWest = createStarStub({ name: "Mirae", coordinates: "05:10:00", x: -4, y: boundary })
const southEast = createStarStub({ name: "Rhea", coordinates: "05:18:00", x: 4, y: boundary })
const skimming = NavigationState.inTransit({
  origin: BodyRef.star({ starId: southWest.id }),
  destination: BodyRef.star({ starId: southEast.id }),
  turnsTraveled: 2,
  turnsRequired: 4,
})
const bodies = destinations({
  systems: [system, ...[west, east, southWest, southEast].map((star) => ({ star: visibleStar(star), planets: [] }))],
})
export const PassingThrough: Story = {
  ...Interactive,
  args: {
    stations: stationedShips(
      [
        createShipViewStub({ ownerPlayerId: player.id, type: ShipType.TRANSPORT, x: 0, y: orbit * 2, navigation: passing }),
        createShipViewStub({
          ownerPlayerId: player.id,
          type: ShipType.SCOUT,
          x: 0,
          y: boundary,
          navigation: { ...skimming, turnsTraveled: 1, turnsRequired: 2 },
        }),
        passingShip(createShipViewStub({ ownerPlayerId: opponent.id, type: ShipType.TRANSPORT, x: orbit, y: boundary }), 90),
      ],
      players,
      player.id,
      bodies,
    ),
  },
}
export const CrossingRoute: Story = {
  ...Interactive,
  args: {
    scans: [],
    stations: stationedShips(
      [createShipViewStub({ ownerPlayerId: player.id, x: -2, y: orbit * 2, navigation: { ...passing, turnsTraveled: 1 } })],
      players,
      player.id,
      bodies,
    ),
  },
}

const turn = TurnNumber.create(14)
const mira = createStarStub({ name: "Mira", coordinates: "45:86:00" })
const nova = createPlanetStub({
  name: "Nova",
  x: -1.45 * orbit,
  y: -1.3 * orbit,
  coordinates: "45:86:01",
  size: PlanetSize.MEDIUM,
  ownerPlayerId: opponent.id,
})
const orion = createPlanetStub({
  name: "Neris",
  x: 1.55 * orbit,
  y: -0.45 * orbit,
  coordinates: "45:86:02",
  size: PlanetSize.LARGE,
  biome: PlanetBiome.GAS,
  ownerPlayerId: opponent.id,
})
const aster = createPlanetStub({ name: "Aster", x: -1.92 * orbit, y: 1.6 * orbit, coordinates: "45:86:03", biome: PlanetBiome.VOLCANIC })
const unseen = [
  unknownPlanet(createPlanetStub({ x: 1.8 * orbit, y: 2.4 * orbit, coordinates: "45:86:04", size: PlanetSize.MEDIUM })),
  unknownPlanet(createPlanetStub({ x: 1.9 * orbit, y: -2.9 * orbit, coordinates: "45:86:05" })),
]
const exploredGasPlanet = { ...visiblePlanet(orion, TurnNumber.create(6)), state: ObservationState.EXPLORED }
const surveyed = { ...visiblePlanet(aster, turn), state: ObservationState.EXPLORED }
const exploredOcean = { ...visiblePlanet(nova, TurnNumber.create(13)), state: ObservationState.EXPLORED }

export const PartialVision: Story = {
  ...Interactive,
  args: {
    turn,
    system: {
      star: visibleStar(mira, turn),
      planets: [visiblePlanet(nova, turn), exploredGasPlanet, visiblePlanet(aster, turn), ...unseen],
    },
    scans: [{ id: "scout", x: -2.5 + orbit * 1.3, y: 0, range: 2.5 }],
  },
}

export const FullFog: Story = {
  ...Interactive,
  args: {
    turn,
    system: {
      star: { ...visibleStar(mira), state: ObservationState.EXPLORED },
      planets: [exploredOcean, exploredGasPlanet, surveyed, ...unseen],
    },
    scans: [],
  },
}

export const UnknownStar: Story = {
  ...Interactive,
  args: {
    turn,
    system: {
      star: unknownStar(mira),
      planets: [exploredOcean, exploredGasPlanet, surveyed, ...unseen],
    },
    scans: [],
  },
}
