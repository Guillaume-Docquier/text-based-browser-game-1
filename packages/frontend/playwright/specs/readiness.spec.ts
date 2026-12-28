import { Time, UnitOfTime } from "@guillaume-docquier/tools-ts"
import { expect, test } from "../fixtures.ts"
import { CreateGamePage } from "../pages/CreateGamePage.ts"
import { GameDetailsPage } from "../pages/GameDetailsPage.ts"

test("an empty turn resolves when all players are ready and resets readiness", async ({ alice, bob }) => {
  const aliceGameDetailsPage = await test.step("Create a game for Alice and Bob", async () => {
    return await CreateGamePage.createGame({
      creator: alice,
      participants: [bob],
      settings: { maxPlayers: 2, turnLength: Time.create(1, UnitOfTime.DAYS) },
    })
  })
  const bobGameDetailsPage = new GameDetailsPage(bob.page)

  const alicePlayersPage = await test.step("Alice starts the game and opens the Players tab", async () => {
    await aliceGameDetailsPage.reload()
    const subscription = alice.page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith("/gameplay.turnState") &&
        response.headers()["content-type"]?.includes("text/event-stream"),
    )
    const galaxyPage = await aliceGameDetailsPage.startGame()
    expect(await (await subscription).httpVersion()).toBe("HTTP/2.0")
    return await galaxyPage.openPlayers()
  })

  const bobPlayersPage = await test.step("Bob opens the Players tab", async () => {
    await bobGameDetailsPage.reload()
    const galaxyPage = await bobGameDetailsPage.openGame()
    const playersPage = await galaxyPage.openPlayers()
    await expect(playersPage.readyButton).toHaveAttribute("aria-pressed", "false")
    await expect(playersPage.opponentNotReady).toBeVisible()
    return playersPage
  })

  await test.step("Alice locks in from the top bar and Bob sees her public status", async () => {
    await alicePlayersPage.toggleLockIn()
    await expect(alicePlayersPage.readyButton).toHaveAttribute("aria-pressed", "true")
    await expect(bobPlayersPage.opponentReady).toBeVisible({ timeout: 15000 })
    await expect(alicePlayersPage.readyCount).toHaveText("1 of 2 ready")
    await expect(bobPlayersPage.readyCount).toHaveText("1 of 2 ready")
  })

  await test.step("Alice cancels lock-in and Bob sees her public status change", async () => {
    await alicePlayersPage.toggleLockIn()
    await expect(alicePlayersPage.readyButton).toHaveAttribute("aria-pressed", "false")
    await expect(bobPlayersPage.opponentNotReady).toBeVisible({ timeout: 15000 })
    await expect(bobPlayersPage.readyCount).toHaveText("0 of 2 ready")
  })

  await test.step("Alice readies", async () => {
    await alicePlayersPage.toggleReady()
    await expect(alicePlayersPage.readyButton).toHaveAttribute("aria-pressed", "true")
  })

  await test.step("Bob readies", async () => {
    await bobPlayersPage.toggleReady()
  })

  await test.step("Both players advance with readiness reset", async () => {
    await expect(bobPlayersPage.turn).toHaveText("Turn 2", { timeout: 15000 })
    await expect(alicePlayersPage.turn).toHaveText("Turn 2", { timeout: 15000 })
    await expect(alicePlayersPage.readyButton).toHaveAttribute("aria-pressed", "false")
    await expect(bobPlayersPage.readyButton).toHaveAttribute("aria-pressed", "false")
    await expect(alicePlayersPage.opponentNotReady).toBeVisible()
  })
})
