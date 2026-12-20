import { noop } from "@guillaume-docquier/tools-ts"
import { type ReactElement, useState } from "react"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { createClaimPlanetOrderStub, createMoveShipOrderStub } from "shared/domain/orders/Order.stub.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { BodyRef } from "shared/domain/world/BodyRef.ts"
import { createPlanetStub } from "shared/domain/world/planets/Planet.stub.ts"
import { NavigationState } from "shared/domain/world/ships/NavigationState.ts"
import { createShipStub } from "shared/domain/world/ships/Ship.stub.ts"
import { ShipType } from "shared/domain/world/ships/ShipType.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import { distanceFromMapCenter, starHitArea } from "@/testing/mapGeometry.ts"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { GalaxyViews } from "../galaxy/GalaxyPage.tsx"
import { createPlayGameContextStub, passingShip, visibleStar, visiblePlanet, unknownPlanet, unknownStar } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { ShipsPage } from "./ShipsPage.tsx"

const sol = createStarStub({ name: "Sol", coordinates: "1:2:0", x: 20, y: 20 })
const terra = createPlanetStub({ name: "Terra", coordinates: "1:2:3", x: 20.0001, y: 20 })
const iris = createStarStub({ name: "Iris", coordinates: "3:4:0", x: 80, y: 20 })
const context = createPlayGameContextStub({
  galaxy: {
    systems: [
      { star: visibleStar(sol), planets: [visiblePlanet(terra, sol.id)] },
      { star: visibleStar(iris), planets: [] },
    ],
  },
})
const alice = context.playerView.player
const bob = createPlayerStub({ alias: "Bob" })
const atTerra = NavigationState.stationed({ at: BodyRef.planet({ planetId: terra.id }) })
const atSol = NavigationState.stationed({ at: BodyRef.star({ starId: sol.id }) })
const first = createShipStub({ ownerPlayerId: alice.id, navigation: atTerra })
const second = createShipStub({ ownerPlayerId: alice.id, navigation: atTerra })
const visitor = createShipStub({ ownerPlayerId: bob.id, navigation: atSol })
const trip = NavigationState.inTransit({
  origin: atSol.at,
  destination: BodyRef.star({ starId: iris.id }),
  turnsTraveled: 1,
  turnsRequired: 3,
})
const flight = passingShip(
  createShipStub({
    ownerPlayerId: bob.id,
    x: 40,
    y: 20,
    navigation: trip,
  }),
  90,
)
const move = createMoveShipOrderStub({ playerId: alice.id, shipId: second.id, destination: atSol.at })
const gameDetails = { ...context.gameDetails, players: [...context.gameDetails.players, bob] }

function Fleet(): ReactElement {
  const [visible, setVisible] = useState(true)
  const ships = visible ? [first, second, visitor, flight] : [first, second, visitor]
  return (
    <PlayGameContextProvider
      {...context}
      gameDetails={gameDetails}
      playerView={{ ...context.playerView, ships }}
      ordersForTurn={{ ...context.ordersForTurn, orders: [move] }}
    >
      <button
        type="button"
        onClick={() => {
          setVisible(false)
        }}
      >
        Lose sight of flight
      </button>
      <ShipsPage />
    </PlayGameContextProvider>
  )
}

function ArrivingShip(): ReactElement {
  const [arrived, setArrived] = useState(false)
  const navigation = arrived ? NavigationState.stationed({ at: trip.destination }) : { ...trip, turnsTraveled: 2 }
  const playerView = {
    ...context.playerView,
    turn: TurnNumber.create(arrived ? 3 : 2),
    ships: [{ ...flight, ownerPlayerId: alice.id, navigation }],
  }
  return (
    <PlayGameContextProvider {...context} gameDetails={gameDetails} playerView={playerView}>
      <button
        type="button"
        onClick={() => {
          setArrived(true)
        }}
      >
        Resolve turn
      </button>
      <ShipsPage />
    </PlayGameContextProvider>
  )
}

async function filter(label: string, option: string): Promise<void> {
  await page.getByRole("combobox", { name: label }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

describe("Ships", () => {
  it("should keep all six column widths stable as owner and status filters change", async () => {
    await page.viewport(1100, 720)
    await renderApplicationPage(<Fleet />)
    const widths = (): number[] =>
      page
        .getByRole("columnheader")
        .all()
        .map((header) => header.element().getBoundingClientRect().width)
    const original = widths()
    expect(
      page
        .getByRole("columnheader")
        .all()
        .map((header) => header.element().textContent),
    ).toStrictEqual(["Ship", "Owner", "Status", "Order", "Navigation", "Arrives in"])
    await page.mark("Show only the stationed ships at Terra", async () => {
      await filter("Owner", "My ships")
      await expect.poll(() => page.getByRole("link", { name: "Locate" }).all()).toHaveLength(2)
      await expect.poll(widths).toEqual(original)
    })
    await page.mark("Filter to an empty list and then a single flight", async () => {
      await filter("Status", "In transit")
      await expect.element(page.getByText("No matching ships")).toBeVisible()
      await expect.poll(widths).toEqual(original)
      await filter("Owner", "Bob")
      await expect.element(page.getByRole("link", { name: "Locate" })).toBeVisible()
      await expect.poll(widths).toEqual(original)
    })
  })

  it("should keep identical ships separate and show the committed destination only on the ordered ship", async () => {
    await page.viewport(1100, 720)
    await renderApplicationPage(<Fleet />)
    await page.mark("Inspect four visible ships, including Bob at Sol", async () => {
      await expect.element(page.getByRole("heading", { name: "Ships 4" })).toBeVisible()
      await expect.element(page.getByRole("row", { name: /Bob Stationed — Sol/ })).toBeVisible()
      await expect.element(page.getByRole("combobox", { name: "Owner" }).getByText("All players", { exact: true })).toBeVisible()
      await expect.element(page.getByRole("combobox", { name: "Status" }).getByText("All statuses", { exact: true })).toBeVisible()
    })
    await page.mark("Compare the two transports at Terra", async () => {
      await filter("Owner", "My ships")
      const transports = page.getByRole("row", { name: /Transport Alice Stationed (—|Move) Terra/ })
      await expect.poll(() => transports.all()).toHaveLength(2)
      await expect.element(transports.first().getByRole("img", { name: "Committed destination" })).not.toBeInTheDocument()
      await expect.poll(() => getComputedStyle(transports.first().element()).backgroundImage).toBe("none")
      const committed = transports.last()
      await expect.element(committed.getByRole("cell", { name: "Move" })).toBeVisible()
      await expect.element(committed.getByRole("img", { name: "Committed destination" })).toBeVisible()
      await expect.element(committed.getByText("—", { exact: true })).toBeVisible()
      await expect
        .element(committed.getByRole("link", { name: "Locate" }))
        .toHaveAttribute("href", `/games/1/play/galaxy?shipId=${second.id}`)
      await expect.poll(() => getComputedStyle(committed.element()).backgroundImage).toContain("repeating-linear-gradient")
      await expect
        .element(committed.getByRole("link", { name: "01:02:03" }))
        .toHaveAttribute("href", `/games/1/play/galaxy?planetId=${terra.id}`)
      await expect
        .element(committed.getByRole("link", { name: "01:02:00" }))
        .toHaveAttribute("href", `/games/1/play/galaxy?starId=${sol.id}`)
    })
  })

  it("should show a committed claim only on the issuing player's colony ship at that planet", async () => {
    await page.viewport(1100, 720)
    const colonyShip = createShipStub({ type: ShipType.COLONY, ownerPlayerId: alice.id, navigation: atTerra })
    const otherShip = createShipStub({ type: ShipType.COLONY, ownerPlayerId: bob.id, navigation: atTerra })
    const claim = createClaimPlanetOrderStub({ playerId: alice.id, shipId: colonyShip.id })
    await renderApplicationPage(
      <PlayGameContextProvider
        {...context}
        gameDetails={gameDetails}
        playerView={{ ...context.playerView, ships: [colonyShip, otherShip] }}
        ordersForTurn={{ ...context.ordersForTurn, orders: [claim] }}
      >
        <ShipsPage />
      </PlayGameContextProvider>,
    )
    await page.mark("Check that Alice's claim keeps the current planet as the only location", async () => {
      const row = page.getByRole("row", { name: /Colony ship Alice Stationed Claim/ })
      await expect.element(row.getByRole("cell", { name: "Terra 01:02:03", exact: true })).toBeVisible()
      await expect.element(row.getByRole("link", { name: "01:02:03" })).toHaveAttribute("href", `/games/1/play/galaxy?planetId=${terra.id}`)
      await expect.poll(() => getComputedStyle(row.element()).backgroundImage).toContain("repeating-linear-gradient")
    })
    await page.mark("Compare Bob's ship at the same planet", async () => {
      const row = page.getByRole("row", { name: /Colony ship Bob Stationed — Terra/ })
      await expect.element(row).toBeVisible()
      await expect.poll(() => getComputedStyle(row.element()).backgroundImage).toBe("none")
    })
  })

  it("should combine filters and remove a flight that leaves vision", async () => {
    await page.viewport(1100, 720)
    await renderApplicationPage(<Fleet />)
    const heading = page.getByRole("heading", { name: /Ships/ })
    await page.mark("Narrow the list to Bob's flight", async () => {
      await filter("Owner", "Bob")
      await expect.element(heading.getByText("2 of 4", { exact: true })).toBeVisible()
      await filter("Status", "In transit")
      await expect.element(heading.getByText("1 of 4", { exact: true })).toBeVisible()
      const row = page.getByRole("row", { name: /Bob In transit —/ })
      await expect.poll(() => getComputedStyle(row.element()).backgroundImage).toBe("none")
      await expect.element(row.getByRole("cell", { name: "??? To ???" })).toBeVisible()
      await expect.element(row.getByText("Unknown", { exact: true })).toBeVisible()
      expect(row.getByRole("link").all()).toHaveLength(1)
      await expect.element(row.getByRole("link", { name: "Locate" })).toHaveAttribute("href", `/games/1/play/galaxy?shipId=${flight.id}`)
    })
    await page.mark("Remove the flight from the player view", async () => {
      await page.getByRole("button", { name: "Lose sight of flight" }).click()
      await expect.element(heading.getByText("0 of 3", { exact: true })).toBeVisible()
      await expect.element(page.getByText("No matching ships")).toBeVisible()
    })
  })

  it("should link an unobserved planet in a move and its unobserved star in a trip by their own IDs", async () => {
    const planet = createPlanetStub({ name: "Aster", coordinates: "03:04:07" })
    const galaxy = {
      systems: [context.playerView.galaxy.systems[0], { star: unknownStar(iris), planets: [unknownPlanet(planet, iris.id)] }],
    }
    const ownFlight = createShipStub({ ownerPlayerId: alice.id, navigation: trip })
    const order = createMoveShipOrderStub({ playerId: alice.id, shipId: first.id, destination: BodyRef.planet({ planetId: planet.id }) })
    await renderApplicationPage(
      <PlayGameContextProvider
        {...context}
        playerView={{ ...context.playerView, galaxy, ships: [first, ownFlight] }}
        ordersForTurn={{ ...context.ordersForTurn, orders: [order] }}
      >
        <ShipsPage />
      </PlayGameContextProvider>,
    )
    await page.mark("Check the destination and travel time for both ships", async () => {
      const committed = page.getByRole("row", { name: /Stationed Move Terra.*Unknown planet/ })
      await expect
        .element(committed.getByRole("link", { name: "03:04:07" }))
        .toHaveAttribute("href", `/games/1/play/galaxy?planetId=${planet.id}`)
      const moving = page.getByRole("row", { name: /In transit — Sol.*Unknown star/ })
      await expect.element(moving.getByRole("link", { name: "03:04:00" })).toHaveAttribute("href", `/games/1/play/galaxy?starId=${iris.id}`)
      await expect.element(moving.getByText("2 turns", { exact: true })).toBeVisible()
    })
  })

  it("should update the ship's row when it arrives", async () => {
    await renderApplicationPage(<ArrivingShip />)
    await page.mark("Check the remaining travel time", async () => {
      const row = page.getByRole("row", { name: /Alice In transit — Sol.*Iris/ })
      await expect.element(row.getByText("1 turn", { exact: true })).toBeVisible()
      await expect.element(row.getByRole("link", { name: "01:02:00" })).toHaveAttribute("href", `/games/1/play/galaxy?starId=${sol.id}`)
      await expect.element(row.getByRole("link", { name: "03:04:00" })).toHaveAttribute("href", `/games/1/play/galaxy?starId=${iris.id}`)
    })
    await page.mark("Resolve the final turn of travel", async () => {
      await page.getByRole("button", { name: "Resolve turn" }).click()
      const row = page.getByRole("row", { name: /Alice Stationed — Iris/ })
      await expect.element(row.getByRole("cell", { name: "— Locate" })).toBeVisible()
      await expect.element(row.getByRole("link", { name: "03:04:00" })).toBeVisible()
      await expect.element(page.getByRole("link", { name: "Locate" })).toHaveAttribute("href", `/games/1/play/galaxy?shipId=${flight.id}`)
    })
  })

  it("should locate a stationed ship at twice the default zoom and reset to the star", async () => {
    await page.viewport(1000, 720)
    await renderApplicationPage(
      <PlayGameContextProvider {...context} playerView={{ ...context.playerView, ships: [first] }}>
        <div className="flex h-[600px]">
          <GalaxyViews planetId={undefined} shipId={first.id} onChangePlanet={noop} />
        </div>
      </PlayGameContextProvider>,
    )
    const map = page.getByRole("group", { name: "Sol Star System map" })
    const planet = map.getByRole("button", { name: /View Terra details/ })
    const relativePlanetWidth = (): number =>
      starHitArea(planet.element()).getBoundingClientRect().width / map.element().getBoundingClientRect().width
    await page.mark("Check the position of Terra and reset the system map", async () => {
      await expect.element(map.getByRole("button", { name: /Transport, Alice, Terra/ })).toHaveAttribute("aria-pressed", "true")
      await expect.poll(() => distanceFromMapCenter(map.element(), starHitArea(planet.element()))).toBeLessThan(1)
      const focusedWidth = relativePlanetWidth()
      await page.getByRole("button", { name: "Reset view" }).click()
      const star = map.getByRole("button", { name: "Return to Galaxy from Sol" })
      await expect.poll(() => distanceFromMapCenter(map.element(), starHitArea(star.element()))).toBeLessThan(1)
      await expect.poll(() => focusedWidth / relativePlanetWidth()).toBeCloseTo(2)
    })
  })

  it("should locate a ship in transit on the galaxy map even inside a star system", async () => {
    const nearSol = { ...flight, x: 20.0002 }
    await renderApplicationPage(
      <PlayGameContextProvider {...context} gameDetails={gameDetails} playerView={{ ...context.playerView, ships: [nearSol] }}>
        <div className="flex h-[600px]">
          <GalaxyViews planetId={undefined} shipId={nearSol.id} onChangePlanet={noop} />
        </div>
      </PlayGameContextProvider>,
    )
    await page.mark("Find the selected ship on the galaxy map near Sol", async () => {
      const map = page.getByRole("group", { name: "Galaxy map" })
      await expect.element(map.getByRole("button", { name: /Transport, Bob, In transit/ })).toHaveAttribute("aria-pressed", "true")
      await expect.element(page.getByRole("group", { name: "Sol Star System map" })).not.toBeInTheDocument()
    })
  })

  it("should center the selected flight at the same zoom as a region click", async () => {
    await page.viewport(1000, 720)
    await renderApplicationPage(
      <PlayGameContextProvider {...context} gameDetails={gameDetails} playerView={{ ...context.playerView, ships: [flight] }}>
        <div className="flex h-[600px]">
          <GalaxyViews planetId={undefined} shipId={flight.id} onChangePlanet={noop} />
        </div>
      </PlayGameContextProvider>,
    )
    const map = page.getByRole("group", { name: "Galaxy map" })
    const ship = map.getByRole("button", { name: /Transport, Bob, In transit/ })
    const region = map.getByRole("button", { name: "Center region 44" })
    const regionWidth = (): number => region.element().getBoundingClientRect().width
    await page.mark("Find Bob's transport at its current position", async () => {
      await expect.element(ship).toHaveAttribute("aria-pressed", "true")
      await expect.poll(() => distanceFromMapCenter(map.element(), ship.element())).toBeLessThan(1)
    })
    await page.mark("Reset the zoom and fit a region", async () => {
      const focusedWidth = regionWidth()
      await ship.click()
      await page.getByRole("button", { name: "Reset view" }).click()
      await expect.poll(regionWidth).toBeLessThan(focusedWidth)
      await region.click()
      await expect.poll(regionWidth).toBeCloseTo(focusedWidth)
    })
  })
})
