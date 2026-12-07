import { Assert, Distance, noop, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetBiome } from "shared/domain/world/planets/PlanetBiome.ts"
import { SUN_ID } from "shared/domain/world/Sol.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { createGalaxy } from "shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "shared/galaxy-creation/GalaxyCreationSettings.ts"
import { createSeededRng } from "shared/testing/createSeededRng.ts"
import { Button } from "@/components/button.tsx"
import { unknownPlanetStub, observedSystemStub, observedPlanetStub } from "../../observation.stub.ts"
import { arrivalSystem, departureSystem, crossSystemOrders, mapOrdersStub } from "../mapOrders.stub.ts"
import { StarSystemMap } from "./StarSystemMap.tsx"

const player = createPlayerStub()
const orbit = Distance.in(Distance.create(5, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS)
const system = observedSystemStub(
  createStarSystemStub({
    star: createStarStub({ id: "00000000-0000-4000-8000-000000000001", name: "Sol" }),
    planets: [
      createPlanetStub({ id: "00000000-0000-4000-8000-000000000002", name: "Terra", x: orbit, y: 0 }),
      createPlanetStub({ id: "00000000-0000-4000-8000-000000000003", name: "Mars", biome: PlanetBiome.VOLCANIC, x: -orbit * 2, y: 0 }),
    ],
  }),
)

const meta = {
  title: "Application/Star System Map",
  component: StarSystemMap,
  args: {
    system,
    players: [player],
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

const generated = createGalaxy({ galaxyCreationSettings: GalaxyCreationSettings, playerIds: [], rng: createSeededRng(1234) })
const sol = generated.systems.find(({ star }) => star.id === SUN_ID)
Assert.isDefined(sol)

export const SolarSystem: Story = { ...Interactive, args: { system: observedSystemStub(sol) } }

export const GasPlanet: Story = {
  ...Interactive,
  args: {
    system: {
      star: createStarStub({ name: "Rigel" }),
      planets: [
        observedPlanetStub({ name: "Cirrus", biome: PlanetBiome.GAS, x: orbit, y: 0 }),
        {
          ...observedPlanetStub({ name: "Nimbus", biome: PlanetBiome.GAS, x: orbit * 2, y: 0 }),
          observation: "remembered",
          observedTurn: 3,
        },
        unknownPlanetStub(observedPlanetStub({ name: "Veil", x: orbit * 3, y: 0 })),
      ],
    },
  },
}

const ceres = departureSystem.planets[0]
Assert.isDefined(ceres)
export const DraftArrival: Story = {
  ...Interactive,
  args: {
    system: departureSystem,
    orders: mapOrdersStub({ destination: { kind: "planet", ...ceres }, destinationSystem: departureSystem, status: "Draft" }),
  },
}
export const IncomingDeparture: Story = {
  ...Interactive,
  args: { system: arrivalSystem, orders: crossSystemOrders },
}
