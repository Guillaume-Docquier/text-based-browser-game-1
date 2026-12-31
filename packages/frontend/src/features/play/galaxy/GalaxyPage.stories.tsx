import { Distance, noop, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ReactElement, useState } from "react"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { createPlayGameContextStub, unknownPlanet, unknownStar, visibleSystem } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { GalaxyViews } from "./GalaxyPage.tsx"

const terra = createPlanetStub({
  name: "Terra",
  coordinates: "01:02:01",
  area: 6,
  x: 30 + Distance.in(Distance.create(5, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS),
  y: 40,
})
const sol = createStarStub({ name: "Sol", coordinates: "01:02:00", x: 30, y: 40 })
const distant = createStarStub({ coordinates: "65:24:00", x: 70, y: 60 })
const target = unknownPlanet(createPlanetStub({ coordinates: "65:24:01", x: 70.0001, y: 60 }))

const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      visibleSystem(
        createStarSystemStub({
          star: sol,
          planets: [terra],
        }),
      ),
      { star: unknownStar(distant), planets: [target] },
    ],
  },
})

const transport = createShipStub({
  ownerPlayerId: context.worldView.player.id,
  x: terra.x,
  y: terra.y,
  navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) }),
})

const flight = createShipStub({
  ownerPlayerId: context.worldView.player.id,
  x: 50,
  y: 50,
  navigation: NavigationState.inTransit({
    departureSpeed: 2,
    origin: BodyRef.star({ starId: sol.id }),
    destination: BodyRef.planet({ planetId: target.id }),
    turnsTraveled: 10,
    turnsRequired: 20,
  }),
})

const meta = {
  title: "Application/Galaxy Page",
  component: GalaxyViews,
  args: { planetId: undefined, onChangePlanet: noop },
  render: function InteractiveGalaxy(args): ReactElement {
    const [id, setId] = useState(args.planetId)
    return <GalaxyViews planetId={id} onChangePlanet={setId} />
  },
  decorators: [
    (Story): ReactElement => (
      <PlayGameContextProvider {...context} worldView={{ ...context.worldView, ships: [transport, flight] }}>
        <div className="flex" style={{ width: 600, height: 600 }}>
          <Story />
        </div>
      </PlayGameContextProvider>
    ),
  ],
} satisfies Meta<typeof GalaxyViews>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}
