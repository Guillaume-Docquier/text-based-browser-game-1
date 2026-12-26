import type { Meta, StoryObj } from "@storybook/react-vite"
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router"
import { type ReactElement, useState } from "react"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { within } from "storybook/test"
import { createPlayGameContextStub, unknownPlanet, visiblePlanet, visibleStar } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { PlanetsPage } from "./PlanetsPage.tsx"

const context = createPlayGameContextStub()
const mira = createPlayerStub({ id: context.worldView.player.id, alias: "Mira" })
const orion = createPlayerStub({ alias: "Orion", color: PlayerColor.LIGHT_PINK })
const turn = TurnNumber.create(14)
const star = createStarStub()
const aster = createPlanetStub({ name: "Aster", coordinates: "55:16:05", metalDensity: 3, metalDeposit: 49, area: 3 })
const eos = createPlanetStub({
  name: "Eos",
  coordinates: "51:34:10",
  ownerPlayerId: orion.id,
  metalDensity: 3,
  metalDeposit: 55,
  size: PlanetSize.MEDIUM,
  area: 12,
})
const iona = createPlanetStub({
  name: "Iona",
  coordinates: "42:19:15",
  ownerPlayerId: orion.id,
  metalDensity: 4,
  metalDeposit: 0,
  area: 6,
})
const juno = createPlanetStub({
  name: "Juno",
  coordinates: "46:11:05",
  ownerPlayerId: mira.id,
  metalDensity: 2,
  metalDeposit: 38,
  size: PlanetSize.MEDIUM,
  area: 9,
})
const neris = createPlanetStub({
  name: "Neris",
  coordinates: "45:86:15",
  ownerPlayerId: orion.id,
  metalDensity: 2,
  metalDeposit: 11,
  size: PlanetSize.MEDIUM,
  area: 10,
})
const terra = createPlanetStub({
  name: "Terra",
  coordinates: "45:68:10",
  ownerPlayerId: mira.id,
  metalDensity: 4,
  metalDeposit: 2,
  size: PlanetSize.LARGE,
  area: 14,
})
const planets = [
  { ...visiblePlanet(aster, turn), state: ObservationState.EXPLORED },
  visiblePlanet(eos, turn),
  { ...visiblePlanet(iona, TurnNumber.create(13)), state: ObservationState.EXPLORED },
  visiblePlanet(juno, turn),
  { ...visiblePlanet(neris, TurnNumber.create(6)), state: ObservationState.EXPLORED },
  visiblePlanet(terra, turn),
  unknownPlanet(createPlanetStub({ coordinates: "72:08:05", size: PlanetSize.LARGE, areaMin: 13, areaMax: 19 })),
  unknownPlanet(createPlanetStub({ coordinates: "54:23:20", size: PlanetSize.SMALL, areaMin: 2, areaMax: 6 })),
  unknownPlanet(
    createPlanetStub({
      id: "00000000-0000-4000-8000-000000000063",
      coordinates: "63:94:10",
      size: PlanetSize.MEDIUM,
      areaMin: 9,
      areaMax: 12,
    }),
  ),
]
const buildings = [
  createBuildingStub({ planetId: terra.id, area: 2, type: BuildingType.MINE }),
  createBuildingStub({ planetId: terra.id, area: 3, type: BuildingType.MINE }),
  createBuildingStub({ planetId: terra.id, area: 4, type: BuildingType.TRADE_CENTER }),
  createBuildingStub({ planetId: terra.id, area: 5, type: BuildingType.TRADE_CENTER }),
  createBuildingStub({ planetId: iona.id, area: 2, type: BuildingType.MINE }),
  createBuildingStub({ planetId: neris.id, area: 2, type: BuildingType.MINE }),
  createBuildingStub({ planetId: neris.id, area: 3, type: BuildingType.MINE }),
  createBuildingStub({ planetId: neris.id, area: 4, type: BuildingType.TRADE_CENTER }),
]
const galaxy = { systems: [{ star: visibleStar(star, turn), planets }] }

const meta = {
  title: "Application/Planets Page",
  component: PlanetsPage,
  parameters: { layout: "fullscreen" },
  decorators: [
    function Observations(Story): ReactElement {
      const [router] = useState(() =>
        createRouter({ routeTree: createRootRoute(), history: createMemoryHistory({ initialEntries: ["/"] }) }),
      )
      return (
        <RouterContextProvider router={router}>
          <PlayGameContextProvider
            {...context}
            gameDetails={{ ...context.gameDetails, players: [mira, orion] }}
            worldView={{ ...context.worldView, galaxy, buildings, turn }}
          >
            <div className="flex h-dvh">
              <Story />
            </div>
          </PlayGameContextProvider>
        </RouterContextProvider>
      )
    },
  ],
} satisfies Meta<typeof PlanetsPage>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}

export const AllPlanets: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Visibility" }))
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole("checkbox", { name: "Unknown" }))
    await userEvent.keyboard("{Escape}")
    await userEvent.click(canvas.getByRole("button", { name: "Planet" }))
  },
}
