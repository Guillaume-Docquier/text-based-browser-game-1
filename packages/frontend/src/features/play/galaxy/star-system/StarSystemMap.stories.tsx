import { Distance, noop, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { createClaimPlanetOrderStub } from "shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetBiome } from "shared/domain/world/planets/PlanetBiome.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { StarSystemSchema } from "shared/domain/world/StarSystem.ts"
import { createGalaxy } from "shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "shared/galaxy-creation/GalaxyCreationSettings.ts"
import { createSeededRng } from "shared/testing/createSeededRng.ts"
import { Button } from "@/components/button.tsx"
import { destinations } from "../../ships/destinations.ts"
import { stationedShips } from "../../ships/stationedShips.ts"
import { StarSystemMap } from "./StarSystemMap.tsx"

const player = createPlayerStub({ alias: "Mira" })
const opponent = createPlayerStub({ alias: "Leo", color: PlayerColor.PURPLE })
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
const system = StarSystemSchema.parse(
  createStarSystemStub({
    star: createStarStub({ name: "Sol", x: 0, y: 0 }),
    planets: [terra, mars],
  }),
)

const meta = {
  title: "Application/Star System Map",
  component: StarSystemMap,
  args: {
    system,
    players,
    stations: stationedShips([], players, player.id),
    resetSignal: 0,
    onSelectGalaxy: noop,
    onSelectPlanet: noop,
  },
} satisfies Meta<typeof StarSystemMap>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {
  render: function Render(args) {
    const [resetSignal, setResetSignal] = useState(args.resetSignal)
    const [selection, setSelection] = useState("Sol")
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
            onSelectPlanet={(planet) => {
              setSelection(planet.name)
            }}
          />
        </div>
      </div>
    )
  },
}

export const StationedShips: Story = {
  ...Interactive,
  args: {
    stations: stationedShips(
      [
        createShipStub({ ownerPlayerId: player.id, type: ShipType.SCOUT, navigation: atTerra }),
        createShipStub({ ownerPlayerId: player.id, type: ShipType.TRANSPORT, navigation: atTerra }),
        createShipStub({ ownerPlayerId: opponent.id, type: ShipType.COLONY, navigation: atTerra }),
        createShipStub({ ownerPlayerId: player.id, type: ShipType.TRANSPORT, navigation: atTerra }),
      ],
      players,
      player.id,
    ),
  },
}

const terraColony = createShipStub({ ownerPlayerId: player.id, type: ShipType.COLONY, navigation: atTerra })
const marsColony = createShipStub({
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
        [marsColony.id, { state: "draft" }],
        [terraColony.id, { state: "committed", order: createClaimPlanetOrderStub({ shipId: terraColony.id, playerId: player.id }) }],
      ]),
    ),
  },
}

export const SolarSystem: Story = {
  ...Interactive,
  args: {
    system: StarSystemSchema.parse(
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
const bodies = destinations({ systems: [system, ...[west, east, southWest, southEast].map((star) => ({ star, planets: [] }))] })
export const PassingThrough: Story = {
  ...Interactive,
  args: {
    stations: stationedShips(
      [
        createShipStub({ ownerPlayerId: player.id, type: ShipType.TRANSPORT, x: 0, y: orbit * 2, navigation: passing }),
        createShipStub({
          ownerPlayerId: player.id,
          type: ShipType.SCOUT,
          x: 0,
          y: boundary,
          navigation: { ...skimming, turnsTraveled: 1, turnsRequired: 2 },
        }),
        createShipStub({ ownerPlayerId: opponent.id, type: ShipType.TRANSPORT, x: orbit, y: boundary, navigation: skimming }),
        createShipStub({
          ownerPlayerId: opponent.id,
          type: ShipType.TRANSPORT,
          x: 2,
          y: orbit * 2,
          navigation: { ...passing, turnsTraveled: 3 },
        }),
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
    stations: stationedShips(
      [createShipStub({ ownerPlayerId: opponent.id, x: -2, y: orbit * 2, navigation: { ...passing, turnsTraveled: 1 } })],
      players,
      player.id,
      bodies,
    ),
  },
}
