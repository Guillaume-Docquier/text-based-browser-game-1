import { Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
import type { GalaxyPage } from "../pages/GalaxyPage.ts"
import { GameDetailsPage } from "../pages/GameDetailsPage.ts"

test("a player can cancel a Hangar departure from the galaxy and leave from the system map", async ({ alice, bob }) => {
  const galaxy = await test.step("Start a game with a second player", async () => {
    const game = await CreateGamePage.createGame({
      creator: alice,
      participants: [bob],
      settings: { maxPlayers: 2, turnLength: Time.create(1, UnitOfTime.DAYS) },
    })
    await game.reload()
    return await game.startGame()
  })
  const star = await test.step("Commit a move from the Hangar to the home star", async () => {
    await galaxy.openStarSystem(galaxy.ownStar(0))
    const name = await galaxy.systemHeading.innerText()
    await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
    await galaxy.selectTransportInHangar()
    await galaxy.chooseDestination(name)
    await expect(galaxy.shipDetails).toContainText("0.00 LY")
    await expect(galaxy.availableCredits).toHaveAttribute("aria-valuetext", "100 of 100 credits available, 1 drafted")
    await galaxy.submitMove()
    await expect(galaxy.cancelMoveButton).toBeEnabled()
    await expect(galaxy.availableCredits).toHaveAttribute("aria-valuenow", "99")
    return name
  })
  await test.step("Check lock in and cancel the same order on the galaxy", async () => {
    await galaxy.backToStarSystem()
    await galaxy.useGalaxyButton()
    await galaxy.selectGalaxyTransport()
    await expect(galaxy.shipDetails).toContainText(star)
    await galaxy.toggleLockIn()
    await expect(galaxy.cancelMoveButton).toBeDisabled()
    await galaxy.toggleLockIn()
    await galaxy.cancelMove()
    await expect(galaxy.shipDetails).toHaveCount(0)
    await expect(galaxy.availableCredits).toHaveAttribute("aria-valuenow", "100")
  })
  await test.step("Redirect the transport to Sol from the system map", async () => {
    await galaxy.openStarSystem(galaxy.ownStar(0))
    await galaxy.selectTransportOnMap()
    await galaxy.chooseDestination("Sol")
    await galaxy.submitMove()
    await expect(galaxy.cancelMoveButton).toBeEnabled()
    await expect(galaxy.shipDetails).toContainText("Sol")
    await expect(galaxy.shipCoordinate("54:13:00")).toBeVisible()
  })
  await test.step("Locate the stationed transport in its home system before departure", async () => {
    const ships = await galaxy.openShips()
    const station = await ships.locateTransport(alice.alias)
    await expect(station.starSystemMap).toHaveAccessibleName(`${star} Star System map`)
    await expect(station.shipDetails).toContainText("Transport")
  })
  await test.step("Open the home planet directly from the transport's coordinates", async () => {
    const ships = await galaxy.openShips()
    const origin = await ships.openTransportOrigin(alice.alias)
    await expect(origin.planetDetails).toBeVisible()
    await expect(origin.starSystemMap).not.toBeVisible()
  })
  await test.step("Follow the committed destination from Ships to Sol", async () => {
    const ships = await galaxy.openShips()
    await expect(ships.transport(alice.alias)).toContainText("Stationed")
    const destination = await ships.openTransportDestination(alice.alias)
    await expect(destination.starSystemMap).toHaveAccessibleName("Sol Star System map")
    await expect(destination.shipDetails).toHaveCount(0)
  })
  await test.step("Resolve the departure and locate the transport on its route", async () => {
    const ships = await galaxy.openShips()
    const bobGame = new GameDetailsPage(bob.page)
    await bobGame.reload()
    const bobGalaxy = await bobGame.openGame()
    const observer = await bobGalaxy.openShips()
    const observedTransport = observer.transport(alice.alias)
    await expect(observedTransport).toContainText("Stationed")
    await expect(observedTransport).not.toContainText("Sol")
    await ships.toggleLockIn()
    await observer.toggleLockIn()
    await expect(ships.transport(alice.alias)).toContainText("In transit", { timeout: 15000 })
    const route = await ships.locateTransport(alice.alias)
    await expect(route.map).toBeVisible()
    await expect(route.shipDetails).toContainText("In transit")
    await expect(route.shipDetails).toContainText("Sol")
    await expect(route.shipCoordinate("54:13:00")).toBeVisible()
    await expect(observedTransport).toContainText("In transit", { timeout: 15000 })
    await expect(observedTransport).toContainText("Unknown")
    await expect(observedTransport).not.toContainText(/Sol|planet \d+|\d\d:\d\d:\d\d/)
  })
})

const destinations = [
  { label: "Unknown star", coordinates: "65:16:00", name: "star 501009" },
  { label: "Unknown planet", coordinates: "65:16:05", name: "planet 745086" },
]

const editors = [
  {
    editor: "Star System",
    selectTransport: async (galaxy: GalaxyPage): Promise<void> => {
      await galaxy.selectTransportOnMap()
    },
  },
  {
    editor: "Hangar",
    selectTransport: async (galaxy: GalaxyPage): Promise<void> => {
      await galaxy.openPlanetProfile(galaxy.ownedPlanet(0))
      await galaxy.selectTransportInHangar()
    },
  },
]

for (const { editor, selectTransport } of editors) {
  for (const { label, coordinates, name } of destinations) {
    test(`a move to ${label} from the ${editor} reveals the name only when the transport reaches scan range`, async ({ alice }) => {
      const galaxy = await test.step(`Select the transport in the ${editor}`, async () => {
        const game = await CreateGamePage.createGame({ creator: alice, settings: { turnLength: Time.create(1, UnitOfTime.DAYS) } })
        const page = await game.startGame()
        await page.openStarSystem(page.ownStar(0))
        await selectTransport(page)
        return page
      })

      const ships = await test.step("Submit the move by coordinates and check the committed destination", async () => {
        await galaxy.chooseDestination(coordinates, `${label} (${coordinates})`)
        await galaxy.submitMove()
        await expect(galaxy.cancelMoveButton).toBeEnabled()
        const list = await galaxy.openShips()
        await expect(list.transport(alice.alias)).toContainText(label)
        await expect(list.transport(alice.alias)).not.toContainText(name)
        await expect(list.transportCoordinate(alice.alias, coordinates)).toBeVisible()
        return list
      })

      const transport = ships.transport(alice.alias)
      await test.step("Depart while the destination is still out of range", async () => {
        await ships.toggleLockIn()
        await expect(transport).toContainText("In transit", { timeout: 15000 })
        await expect(transport).toContainText("1 turn")
        await expect(transport).toContainText(label)
        await expect(transport).not.toContainText(name)
        await expect(ships.transportCoordinate(alice.alias, coordinates)).toBeVisible()
      })

      await test.step("Arrive and see the observed name at the same coordinates", async () => {
        await ships.toggleLockIn()
        await expect(transport).toContainText("Stationed", { timeout: 15000 })
        await expect(transport).toContainText(name)
        await expect(ships.transportCoordinate(alice.alias, coordinates)).toBeVisible()
      })
    })
  }
}
