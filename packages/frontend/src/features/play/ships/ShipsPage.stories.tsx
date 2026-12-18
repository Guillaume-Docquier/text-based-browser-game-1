import type { Meta, StoryObj } from "@storybook/react-vite"
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router"
import { type ReactElement, useState } from "react"
import { createClaimPlanetOrderStub, createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { ShipsPage } from "./ShipsPage.tsx"

const terra = createPlanetStub({ name: "Terra", coordinates: "01:02:01" })
const juno = createPlanetStub({ name: "Juno", coordinates: "56:95:04" })
const rhea = createPlanetStub({ name: "Rhea", coordinates: "05:18:06" })
const lyra = createStarStub({ name: "Lyra", coordinates: "01:10:00" })
const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      { star: createStarStub({ coordinates: "01:02:00" }), planets: [terra] },
      { star: createStarStub({ coordinates: "56:95:00" }), planets: [juno] },
      { star: createStarStub({ coordinates: "05:18:00" }), planets: [rhea] },
      { star: lyra, planets: [] },
    ],
  },
})
const ownerPlayerId = context.playerView.player.id
const atTerra = NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) })
const destination = BodyRef.planet({ planetId: juno.id })
const transport = createShipStub({ ownerPlayerId, navigation: atTerra })
const colony = createShipStub({ ownerPlayerId, type: ShipType.COLONY, navigation: atTerra })
const ships = [
  transport,
  colony,
  createShipStub({
    ownerPlayerId,
    type: ShipType.COLONY,
    navigation: NavigationState.stationed({ at: BodyRef.planet({ planetId: rhea.id }) }),
  }),
  createShipStub({
    ownerPlayerId,
    type: ShipType.SCOUT,
    navigation: NavigationState.inTransit({ origin: BodyRef.star({ starId: lyra.id }), destination, turnsRequired: 3, turnsTraveled: 1 }),
  }),
]
const orders = [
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
            playerView={{ ...context.playerView, ships }}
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
