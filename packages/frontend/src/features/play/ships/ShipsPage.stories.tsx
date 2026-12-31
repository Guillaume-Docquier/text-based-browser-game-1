import type { Meta, StoryObj } from "@storybook/react-vite"
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router"
import { type ReactElement, useState } from "react"
import { createClaimPlanetOrderStub, createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createPlayGameContextStub, passingShip, visibleStar, visiblePlanet, unknownPlanet, unknownStar } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { ShipsPage } from "./ShipsPage.tsx"

const terra = createPlanetStub({ name: "Terra", coordinates: "01:02:01" })
const juno = createPlanetStub({ name: "Juno", coordinates: "56:95:04" })
const rhea = createPlanetStub({ name: "Rhea", coordinates: "05:18:06" })
const lyra = createStarStub({ name: "Lyra", coordinates: "01:10:00" })
const sol = createStarStub({ name: "Sol", coordinates: "01:02:00" })
const iris = createStarStub({ name: "Iris", coordinates: "56:95:00" })
const aster = createStarStub({ coordinates: "05:18:00" })
const orion = createPlayerStub({ alias: "Orion", color: PlayerColor.LIGHT_PINK })
const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      { star: visibleStar(sol), planets: [visiblePlanet(terra)] },
      { star: visibleStar(iris), planets: [visiblePlanet(juno)] },
      { star: unknownStar(aster), planets: [unknownPlanet(rhea)] },
      { star: visibleStar(lyra), planets: [] },
    ],
  },
})
const ownerPlayerId = context.worldView.player.id
const atTerra = NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) })
const destination = BodyRef.planet({ planetId: juno.id })
const scout = createShipStub({ ownerPlayerId, type: ShipType.SCOUT, navigation: atTerra })
const unexploredDestination = BodyRef.planet({ planetId: rhea.id })
const transport = createShipStub({ ownerPlayerId, navigation: atTerra })
const colony = createShipStub({ ownerPlayerId, type: ShipType.COLONY, navigation: atTerra })
const ships = [
  createShipStub({ ownerPlayerId, navigation: atTerra }),
  createShipStub({ ownerPlayerId: orion.id, type: ShipType.SCOUT, navigation: atTerra }),
  colony,
  transport,
  scout,
  createShipStub({
    ownerPlayerId,
    type: ShipType.COLONY,
    navigation: NavigationState.inTransit({ departureSpeed: 2, origin: atTerra.at, destination, turnsRequired: 5, turnsTraveled: 2 }),
  }),
  createShipStub({
    ownerPlayerId,
    type: ShipType.SCOUT,
    navigation: NavigationState.inTransit({
      departureSpeed: 2,
      origin: BodyRef.star({ starId: lyra.id }),
      destination: unexploredDestination,
      turnsRequired: 3,
      turnsTraveled: 2,
    }),
  }),
  passingShip(createShipStub({ ownerPlayerId: orion.id }), 90),
]
const orders = [
  createMoveShipOrderStub({ playerId: ownerPlayerId, shipId: scout.id, destination: unexploredDestination }),
  createMoveShipOrderStub({ playerId: ownerPlayerId, shipId: transport.id, destination }),
  createClaimPlanetOrderStub({ playerId: ownerPlayerId, shipId: colony.id }),
]

const meta = {
  title: "Application/Ships Page",
  component: ShipsPage,
  parameters: { layout: "fullscreen" },
  decorators: [
    function Fleet(Story): ReactElement {
      const [router] = useState(() =>
        createRouter({ routeTree: createRootRoute(), history: createMemoryHistory({ initialEntries: ["/"] }) }),
      )
      return (
        <RouterContextProvider router={router}>
          <PlayGameContextProvider
            {...context}
            gameDetails={{ ...context.gameDetails, players: [...context.gameDetails.players, orion] }}
            worldView={{ ...context.worldView, ships }}
            ordersForTurn={{ ...context.ordersForTurn, orders }}
          >
            <Story />
          </PlayGameContextProvider>
        </RouterContextProvider>
      )
    },
  ],
} satisfies Meta<typeof ShipsPage>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}
