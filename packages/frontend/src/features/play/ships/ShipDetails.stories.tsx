import { Assert, noop } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ReactElement, useState } from "react"
import { createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { PlayerColor } from "shared/domain/players/PlayerColor.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { createPlayGameContextStub, passingShip, unknownPlanet, unknownStar, visiblePlanet, visibleStar } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { destinations } from "./destinations.ts"
import { ShipDetails } from "./ShipDetails.tsx"
import { stationedShips } from "./stationedShips.ts"

const origin = createPlanetStub({ name: "ElysiumBeyondTheLastStarsOfAndromeda", coordinates: "18:32:05" })
const destination = createPlanetStub({ name: "StarfallCitadelOfTheNorthernFrontier", coordinates: "28:41:10", x: 14 })
const neri = createStarStub({ coordinates: "18:32:00" })
const iris = createStarStub({ coordinates: "28:41:00", x: 14 })
const vega = createStarStub({ coordinates: "54:23:00", x: 6.8 })
const hidden = createPlanetStub({ coordinates: "54:23:20", x: 6.8 })
const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      { star: visibleStar(neri), planets: [visiblePlanet(origin, neri.id)] },
      { star: visibleStar(iris), planets: [visiblePlanet(destination, iris.id)] },
      { star: unknownStar(vega), planets: [unknownPlanet(hidden, vega.id)] },
    ],
  },
})
const bodies = destinations(context.playerView.galaxy)
const mira = createPlayerStub({ id: context.playerView.player.id, alias: "Mira" })
const orion = createPlayerStub({ alias: "Orion", color: PlayerColor.LIGHT_PINK })
const scout = { ownerPlayerId: mira.id, type: ShipType.SCOUT }
const from = BodyRef.planet({ planetId: origin.id })
const to = BodyRef.planet({ planetId: destination.id })
const stationed = createShipStub({ ...scout, navigation: NavigationState.stationed({ at: from }) })
const moving = createShipStub({
  ...scout,
  x: 4,
  navigation: NavigationState.inTransit({ origin: from, destination: to, turnsRequired: 4, turnsTraveled: 1 }),
})
const passing = passingShip(createShipStub({ ownerPlayerId: orion.id, x: 5 }), 90)
const order = createMoveShipOrderStub({
  playerId: mira.id,
  shipId: stationed.id,
  destination: BodyRef.planet({ planetId: hidden.id }),
  cost: 34,
})
const target = bodies.get(hidden.id)
Assert.isDefined(target)
const stations = stationedShips(
  [stationed, moving, passing],
  [mira, orion],
  mira.id,
  bodies,
  new Map([[stationed.id, { state: "committed", destination: target, order }]]),
)
const [own, other] = stations.flights

const meta = {
  title: "Application/Ship Details",
  component: ShipDetails,
  args: { entry: own },
  render: function Render({ entry }): ReactElement {
    const [selected, setSelected] = useState<string>()
    const [canceled, setCanceled] = useState(false)
    const [turnEndsAt] = useState(() => new Date(Date.now() + 3_600_000).toISOString())
    const current = { ...entry }
    if (canceled) {
      delete current.departure
    }
    return (
      <PlayGameContextProvider {...context} turnState={{ ...context.turnState, turnEndsAt }}>
        <div className="relative h-[36rem] w-88 bg-[#07111f] p-4">
          <output>{selected}</output>
          <ShipDetails
            entry={current}
            map={{
              pinned: true,
              onSelectBody: (body) => {
                setSelected(bodies.get(BodyRef.id(body))?.label)
              },
            }}
            canStart={false}
            actions={{
              submit: { isPending: false, error: null, submit: noop },
              cancel: {
                isPending: false,
                error: null,
                cancel: () => {
                  setCanceled(true)
                },
              },
            }}
          />
        </div>
      </PlayGameContextProvider>
    )
  },
} satisfies Meta<typeof ShipDetails>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {}
export const CommittedMove: Story = { args: { entry: stations.departures[0].entry } }
export const RestrictedFlight: Story = { args: { entry: other } }
