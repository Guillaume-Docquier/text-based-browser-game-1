import { Distance, noop, UnitOfDistance } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ReactElement, useState } from "react"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createStarSystemStub } from "shared/domain/world/StarSystem.stub.ts"
import { StarSystemSchema } from "shared/domain/world/StarSystem.ts"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { GalaxyViews } from "./GalaxyPage.tsx"

const terra = createPlanetStub({
  id: "00000000-0000-4000-8000-000000000002",
  name: "Terra",
  area: 6,
  x: 30 + Distance.in(Distance.create(5, UnitOfDistance.ASTRONOMICAL_UNITS), UnitOfDistance.LIGHT_YEARS),
  y: 40,
})
const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      StarSystemSchema.parse(
        createStarSystemStub({
          star: createStarStub({ id: "00000000-0000-4000-8000-000000000003", name: "Sol", x: 30, y: 40 }),
          planets: [terra],
        }),
      ),
    ],
  },
})

const transport = createShipStub({
  ownerPlayerId: context.playerView.player.id,
  navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) }),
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
      <PlayGameContextProvider {...context} playerView={{ ...context.playerView, ships: [transport] }}>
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
