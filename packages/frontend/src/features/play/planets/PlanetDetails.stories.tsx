import { noop } from "@guillaume-docquier/tools-ts"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentProps, type ReactElement, useState } from "react"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { ObservationState } from "shared/domain/observations/ObservationState.ts"
import {
  createTransferCargoOrderStub,
  createBuildShipOrderStub,
  createClaimPlanetOrderStub,
  createMoveShipOrderStub,
  createBuildStructureOrderStub,
} from "shared/domain/orders/Order.stub.ts"
import type { Order } from "shared/domain/orders/Order.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { Credits } from "shared/domain/players/Credits.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { InventoryRef } from "shared/domain/world/InventoryRef.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { PlanetSize } from "shared/domain/world/planets/PlanetSize.ts"
import { createResourceStub } from "shared/domain/world/resources/Resource.stub.ts"
import type { Resource } from "shared/domain/world/resources/Resource.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { calculateBuildShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildShipOrderCost.ts"
import { calculateBuildStructureOrderCost } from "shared/game-rules/orders/cost-calculators/calculateBuildStructureOrderCost.ts"
import { calculateMoveShipOrderCost } from "shared/game-rules/orders/cost-calculators/calculateMoveShipOrderCost.ts"
import { fn, within } from "storybook/test"
import { CreditBalance } from "../components/CreditBalance.tsx"
import { useCreditBalance } from "../orders/useCreditBalance.ts"
import { createPlayGameContextStub, visibleStar, visiblePlanet, unknownPlanet } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { destinations } from "../ships/destinations.ts"
import { PlanetDetails } from "./PlanetDetails.tsx"

const turn = TurnNumber.create(14)
const sol = visibleStar(createStarStub({ name: "Sol", coordinates: "01:02:00", x: 0.0001, y: 0 }), turn)
const iris = visibleStar(createStarStub({ name: "Iris", coordinates: "56:95:00", x: 2.5001 }), turn)
const juno = visiblePlanet(createPlanetStub({ name: "Juno", coordinates: "56:95:04", x: 2.5, y: 0 }), turn)
const game = createPlayGameContextStub()
const nova = createPlayerStub({ alias: "Nova" })
const neris = createPlanetStub({
  name: "Neris",
  coordinates: "45:86:10",
  ownerPlayerId: nova.id,
  size: PlanetSize.MEDIUM,
  area: 10,
  metalDensity: 2,
  metalDeposit: 11,
})
const owner = createPlayerStub({ id: game.worldView.player.id, alias: "Mira" })
const ownerPlayerId = game.worldView.player.id
const terra = visiblePlanet(
  createPlanetStub({
    ownerPlayerId,
    name: "Terra",
    coordinates: "1:2:1",
    x: 0,
    y: 0,
    size: PlanetSize.LARGE,
    area: 19,
    metalDensity: 8,
    metalDeposit: 1240,
  }),
  turn,
)
const atTerra = NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) })
const defaultShips = [
  createShipStub({ ownerPlayerId, type: ShipType.SCOUT, navigation: atTerra }),
  createShipStub({ ownerPlayerId, type: ShipType.TRANSPORT, navigation: atTerra, x: terra.x, y: terra.y }),
  createShipStub({ ownerPlayerId, type: ShipType.SCOUT, navigation: atTerra }),
]
type StoryProps = ComponentProps<typeof PlanetDetails> & {
  cargo?: Resource[]
  existingOrders?: Order[]
  metal?: number
  credits?: number
  committed?: boolean
  locked?: boolean
  ships?: typeof defaultShips
}

function StoryCredits(): ReactElement | null {
  const balance = useCreditBalance()
  return balance === undefined ? null : (
    <div className="flex justify-end border-b bg-background px-5 py-2">
      <CreditBalance {...balance} />
    </div>
  )
}

function InteractivePlanet({
  cargo,
  existingOrders,
  metal = 0,
  ships = defaultShips,
  credits = 100,
  committed = false,
  locked = false,
  ...props
}: StoryProps): ReactElement {
  const [turnEndsAt] = useState(() => new Date(Date.now() + 3600000).toISOString())
  const [orders, setOrders] = useState<Order[]>(() =>
    committed
      ? [
          createBuildStructureOrderStub({
            playerId: ownerPlayerId,
            turn,
            planetId: props.planet.id,
            area: 3,
            buildingType: BuildingType.TRADE_CENTER,
            cost: 5,
          }),
        ]
      : (existingOrders ?? []),
  )
  const inventory = Array.from({ length: metal }, (_, index) =>
    createResourceStub({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      location: InventoryRef.planet({ planetId: props.planet.id }),
    }),
  )
  inventory.push(...(cargo ?? []))
  const galaxy = {
    systems: [
      { star: sol, planets: [props.planet] },
      { star: iris, planets: [juno] },
    ],
  }
  const player = { ...game.worldView.player, credits: Credits.create(credits) }
  return (
    <PlayGameContextProvider
      {...game}
      gameDetails={{ ...game.gameDetails, creator: owner, players: [owner, nova] }}
      worldView={{ ...game.worldView, turn, player, galaxy, ships, inventory, buildings: [...props.buildings] }}
      ordersForTurn={{ turn, orders }}
      turnState={{
        ...game.turnState,
        turn,
        turnEndsAt,
        readinessByPlayerId: { [ownerPlayerId]: locked },
      }}
    >
      <div className="flex h-screen flex-col">
        <StoryCredits />
        <PlanetDetails
          {...props}
          actions={{
            submit: {
              isPending: false,
              error: null,
              submit: (details, callbacks = { onSuccess: noop, onError: noop }) => {
                if (details.type === OrderType.MOVE_SHIP) {
                  const ship = ships.find((item) => item.id === details.shipId)
                  const destination = destinations(galaxy).get(BodyRef.id(details.destination))
                  if (ship !== undefined && destination !== undefined) {
                    setOrders([
                      ...orders,
                      createMoveShipOrderStub({
                        ...details,
                        playerId: ownerPlayerId,
                        cost: calculateMoveShipOrderCost(ship, destination.body),
                      }),
                    ])
                  }
                }
                const draft = { ...details, playerId: ownerPlayerId, gameId: game.worldView.gameId, turn }
                if (draft.type === OrderType.TRANSFER_CARGO) {
                  setOrders([...orders, createTransferCargoOrderStub(draft)])
                  callbacks.onSuccess()
                }
                if (draft.type === OrderType.CLAIM_PLANET) {
                  setOrders([...orders, createClaimPlanetOrderStub(draft)])
                }
                if (draft.type === OrderType.BUILD_SHIP) {
                  setOrders([...orders, createBuildShipOrderStub({ ...draft, cost: calculateBuildShipOrderCost(draft) })])
                }
                if (draft.type === OrderType.BUILD_STRUCTURE) {
                  setOrders([...orders, createBuildStructureOrderStub({ ...draft, cost: calculateBuildStructureOrderCost(draft) })])
                }
              },
            },
            cancel: {
              isPending: false,
              error: null,
              cancel: (id) => {
                setOrders(orders.filter((order) => order.id !== id))
              },
            },
          }}
        />
      </div>
    </PlayGameContextProvider>
  )
}

const meta = {
  title: "Application/PlanetDetails",
  component: PlanetDetails,
  parameters: { layout: "fullscreen" },
  render: InteractivePlanet,
  args: {
    credits: 100,
    locked: false,
    committed: false,
    planet: terra,
    buildings: [createBuildingStub({ planetId: terra.id, area: 1, type: BuildingType.COMMAND_CENTER })],
    ownerName: "Mira",
    onBack: fn(),
  },
} satisfies Meta<StoryProps>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {}
export const CrowdedHangar: Story = {
  args: {
    ships: [
      ...defaultShips,
      createShipStub({ ownerPlayerId, type: ShipType.SCOUT, navigation: atTerra }),
      createShipStub({ ownerPlayerId, type: ShipType.TRANSPORT, navigation: atTerra }),
      createShipStub({ ownerPlayerId, type: ShipType.SCOUT, navigation: atTerra }),
      createShipStub({ ownerPlayerId, type: ShipType.COLONY, navigation: atTerra }),
    ],
  },
}

export const Unclaimed: Story = {
  args: {
    buildings: [],
    planet: visiblePlanet(createPlanetStub({ name: "Atlas", ownerPlayerId: null, area: 2, metalDeposit: 0 }), turn),
    ships: [],
    ownerName: undefined,
  },
}

export const Unknown: Story = {
  args: {
    planet: unknownPlanet(createPlanetStub({ coordinates: "45:86:15", size: PlanetSize.MEDIUM, areaMin: 7, areaMax: 12 })),
    ownerName: undefined,
    buildings: [],
    ships: [],
  },
}

export const Explored: Story = {
  args: {
    planet: { ...visiblePlanet(neris, TurnNumber.create(6)), state: ObservationState.EXPLORED },
    ownerName: nova.alias,
    buildings: [
      createBuildingStub({ planetId: neris.id, area: 1, type: BuildingType.COMMAND_CENTER }),
      createBuildingStub({ planetId: neris.id, area: 2, type: BuildingType.SHIPYARD }),
      createBuildingStub({ planetId: neris.id, area: 4, type: BuildingType.REFINERY }),
      createBuildingStub({ planetId: neris.id, area: 6, type: BuildingType.MINE }),
      createBuildingStub({ planetId: neris.id, area: 7, type: BuildingType.TRADE_CENTER }),
    ],
    ships: [],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 1" }))
  },
}

export const SurveyedThisTurn: Story = {
  args: {
    planet: { ...visiblePlanet(createPlanetStub({ name: "Atlas", area: 2 }), turn), state: ObservationState.EXPLORED },
    ownerName: undefined,
    buildings: [],
    ships: [],
  },
}

export const Transport: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Transport Mira" }))
  },
}

export const CommandCenter: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 1" }))
  },
}

export const TradeCenter: Story = {
  args: {
    buildings: [{ ...meta.args.buildings[0], type: BuildingType.TRADE_CENTER, area: AreaNumber.create(3) }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
  },
}

export const Shipyard: Story = {
  args: {
    buildings: [{ ...meta.args.buildings[0], type: BuildingType.SHIPYARD, area: AreaNumber.create(2) }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 2" }))
  },
}

export const Mine: Story = {
  args: {
    planet: visiblePlanet(createPlanetStub({ ...terra, metalDensity: 4, metalDeposit: 2 }), turn),
    metal: 18,
    buildings: [
      ...meta.args.buildings,
      createBuildingStub({ planetId: terra.id, area: 2, type: BuildingType.TRADE_CENTER }),
      createBuildingStub({ planetId: terra.id, area: 3, type: BuildingType.TRADE_CENTER }),
      createBuildingStub({ planetId: terra.id, area: 4, type: BuildingType.MINE }),
      createBuildingStub({ planetId: terra.id, area: 5, type: BuildingType.MINE }),
    ],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 4" }))
  },
}

export const SelectedResource: Story = {
  args: Mine.args,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getAllByRole("button", { name: "Metal" })[0])
  },
}

export const Depleted: Story = {
  args: { ...Mine.args, metal: 80, planet: visiblePlanet(createPlanetStub({ ...terra, metalDensity: 4, metalDeposit: 0 }), turn) },
}

export const DraftConstruction: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
    await userEvent.click(canvas.getByRole("combobox", { name: "Building" }))
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole("option", { name: "Trade center" }))
  },
}

export const CapacityFull: Story = {
  args: { committed: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 4" }))
  },
}

export const CommittedConstruction: Story = {
  args: { committed: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Area 3" }))
  },
}

export const InsufficientCredits: Story = {
  args: { credits: 4 },
  play: DraftConstruction.play,
}

export const LockedIn: Story = {
  args: { committed: true, locked: true },
  play: CommittedConstruction.play,
}

export const DraftMove: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Transport Mira" }))
    await userEvent.click(canvas.getByRole("radio", { name: "Move" }))
    await userEvent.click(canvas.getByRole("combobox", { name: "Destination" }))
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole("option", { name: "Juno (56:95:04)" }))
  },
}
export const CommittedMove: Story = {
  play: async (context) => {
    await DraftMove.play?.(context)
    await context.userEvent.click(context.canvas.getByRole("button", { name: "Submit move" }))
  },
}

export const Claimable: Story = {
  args: {
    planet: { ...meta.args.planet, ownerPlayerId: null },
    buildings: [],
    ownerName: undefined,
    ships: [createShipStub({ ownerPlayerId, type: ShipType.COLONY, navigation: atTerra, x: terra.x, y: terra.y })],
  },
}

export const DraftClaim: Story = {
  ...Claimable,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Colony ship Mira" }))
    await userEvent.click(canvas.getByRole("radio", { name: "Claim planet" }))
  },
}

export const CommittedClaim: Story = {
  ...Claimable,
  play: async (context) => {
    await DraftClaim.play?.(context)
    await context.userEvent.click(context.canvas.getByRole("button", { name: "Submit claim" }))
  },
}

const freighter = createShipStub({ ownerPlayerId, type: ShipType.TRANSPORT, navigation: atTerra })
const scout = createShipStub({ ownerPlayerId, type: ShipType.SCOUT, navigation: atTerra })
const scoutMetal = createResourceStub({ location: InventoryRef.ship({ shipId: scout.id }) })
const transportMetal = createResourceStub({ location: InventoryRef.ship({ shipId: freighter.id }) })
const cargo = [scoutMetal, transportMetal]
const moves = [freighter, scout].map((ship) =>
  createMoveShipOrderStub({ turn, playerId: ownerPlayerId, shipId: ship.id, destination: BodyRef.planet({ planetId: juno.id }) }),
)

export const CargoTransfers: Story = {
  args: {
    ships: [freighter, scout, createShipStub({ ownerPlayerId, type: ShipType.COLONY, navigation: atTerra })],
    metal: 5,
    cargo,
    existingOrders: moves,
  },
}
export const ForeignWarehouse: Story = {
  args: {
    ...CargoTransfers.args,
    planet: { ...terra, ownerPlayerId: nova.id },
    ownerName: nova.alias,
    ships: [freighter, scout, createShipStub({ ownerPlayerId: nova.id, type: ShipType.TRANSPORT, navigation: atTerra })],
  },
}

export const TransferPreview: Story = {
  ...CargoTransfers,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Scout Mira/ }))
    const details = within(canvas.getByRole("region", { name: "Ship details" }))
    await userEvent.click(details.getByRole("button", { name: "Send cargo" }))
    const body = within(canvasElement.ownerDocument.body)
    const dialog = within(await body.findByRole("dialog", { name: "Transfer cargo" }))
    await userEvent.click(dialog.getByRole("combobox", { name: "To" }))
    await userEvent.click(await body.findByRole("option", { name: /Transport/ }))
    await userEvent.click(dialog.getByRole("button", { name: "Metal" }))
  },
}

const warehouseInventory = InventoryRef.planet({ planetId: terra.id })
const fullShipment = Array.from({ length: 16 }, () => createResourceStub({ location: warehouseInventory }))

export const SixteenResourceTransfer: Story = {
  name: "16 resources in one transfer",
  args: {
    ships: [freighter],
    cargo: fullShipment,
    existingOrders: [
      createTransferCargoOrderStub({
        turn,
        playerId: ownerPlayerId,
        from: warehouseInventory,
        to: InventoryRef.ship({ shipId: freighter.id }),
        resourceIds: fullShipment.map((item) => item.id),
      }),
    ],
  },
}

export const BlockedCancellation: Story = {
  args: {
    ...CargoTransfers.args,
    existingOrders: [
      ...moves,
      createTransferCargoOrderStub({
        turn,
        playerId: ownerPlayerId,
        from: scoutMetal.location,
        to: InventoryRef.planet({ planetId: terra.id }),
        resourceIds: [scoutMetal.id],
      }),
      createTransferCargoOrderStub({
        turn,
        playerId: ownerPlayerId,
        from: transportMetal.location,
        to: scoutMetal.location,
        resourceIds: [transportMetal.id],
      }),
    ],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Scout Mira/ }))
  },
}
