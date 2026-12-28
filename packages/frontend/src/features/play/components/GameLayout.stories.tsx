import type { Meta, StoryObj } from "@storybook/react-vite"
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider, useLocation } from "@tanstack/react-router"
import { type ReactElement, useState } from "react"
import { createBuildStructureOrderStub } from "shared/domain/orders/Order.stub.ts"
import { Credits } from "shared/domain/players/Credits.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import type { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { createGalaxy } from "shared/galaxy-creation/createGalaxy.ts"
import { GalaxyCreationSettings } from "shared/galaxy-creation/GalaxyCreationSettings.ts"
import { createSeededRng } from "shared/testing/createSeededRng.ts"
import { GalaxyViews } from "../galaxy/GalaxyPage.tsx"
import { PlanetsPage } from "../planets/PlanetsPage.tsx"
import { createPlayGameContextStub, visibleGalaxy } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { PlayersView } from "../players/PlayersPage.tsx"
import { ShipsPage } from "../ships/ShipsPage.tsx"
import { GameLayoutView } from "./GameLayout.tsx"

const galaxy = visibleGalaxy(
  createGalaxy({
    galaxyCreationSettings: { ...GalaxyCreationSettings, GALAXY_SYSTEMS_COUNT: 0 },
    playerIds: [],
    rng: createSeededRng(42),
  }),
)
const { gameDetails, worldView, turnState } = createPlayGameContextStub({ galaxy })
const players = [...gameDetails.players, ...["Nova", "Mira", "Leo", "Orion", "Juno"].map((alias) => createPlayerStub({ alias }))]
const player = { ...worldView.player, credits: Credits.create(1000) }
const orders = [createBuildStructureOrderStub({ playerId: player.id, cost: 250 })]

function Hud(): ReactElement {
  const path = useLocation({ select: (location) => location.pathname })
  const [planetId, setPlanetId] = useState<PlanetId>()
  const [locked, setLocked] = useState(false)
  const [turnEndsAt] = useState(() => new Date(Date.now() + Temporal.Duration.from("PT8H42M16S").total("milliseconds")).toISOString())
  const readinessByPlayerId = Object.fromEntries(players.map(({ id }, index) => [id, index === 0 ? locked : index <= 3]))
  const action = {
    isPending: false,
    error: null,
    submit: ({ isReady }: { isReady: boolean }): void => {
      setLocked(isReady)
    },
  }
  return (
    <PlayGameContextProvider
      gameDetails={{ ...gameDetails, players }}
      worldView={{ ...worldView, player }}
      ordersForTurn={{ turn: worldView.turn, orders }}
      turnState={{ ...turnState, turnEndsAt, readinessByPlayerId }}
    >
      <GameLayoutView gameId={gameDetails.id} updateReadiness={action}>
        {path.endsWith("/planets") && <PlanetsPage />}
        {path.endsWith("/ships") && <ShipsPage />}
        {path.endsWith("/players") && <PlayersView updateReadiness={action} />}
        {path.endsWith("/galaxy") && <GalaxyViews starId={galaxy.systems[0].star.id} planetId={planetId} onChangePlanet={setPlanetId} />}
      </GameLayoutView>
    </PlayGameContextProvider>
  )
}

const meta = {
  title: "Application/Game Layout",
  component: GameLayoutView,
  parameters: { layout: "fullscreen" },
  render: function Render(): ReactElement {
    const [router] = useState(() =>
      createRouter({
        routeTree: createRootRoute({ component: Hud, notFoundComponent: Hud }),
        history: createMemoryHistory({ initialEntries: ["/games/1/play/galaxy"] }),
      }),
    )
    return <RouterProvider router={router} />
  },
} satisfies Meta<typeof GameLayoutView>

export default meta
export const Interactive: StoryObj = {}
