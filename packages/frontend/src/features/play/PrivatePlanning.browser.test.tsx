import type { PrivatePlanningState } from "@api-types"
import { Assert, Logger } from "@guillaume-docquier/tools-ts"
import { http, HttpResponse } from "msw"
import { sse } from "msw/sse"
import { GameIdSchema } from "shared/domain/games/GameId.ts"
import { AcceptedOrderSchema } from "shared/domain/orders/Order.ts"
import { createPlayerStub } from "shared/domain/players/Player.stub.ts"
import { createBuildingStub } from "shared/domain/world/buildings/Building.stub.ts"
import { BuildingType } from "shared/domain/world/buildings/Building.ts"
import { createStarStub } from "shared/domain/world/stars/Star.stub.ts"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import { LoggerProvider } from "@/lib/LoggerContext.tsx"
import { setupBrowserApiWorker } from "@/testing/browserApiWorker.ts"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { observedPlanetStub } from "./observation.stub.ts"
import { PlanetPage } from "./planets/PlanetPage.tsx"
import { createPlayGameContextStub } from "./PlayContext.stub.ts"
import { PlayGameLayout } from "./PlayGameLayout.tsx"

describe("Private planning in the planet editor", () => {
  const worker = setupBrowserApiWorker()

  it("should fit the exact balance and draft deduction above the planet view", async () => {
    const { acknowledge } = await submitConstruction(worker, "54.853658536585367")
    acknowledge()
    const meter = page.getByRole("meter", { name: "Available credits" })
    const deduction = page.getByText("Draft −$30 · $24.853658536585367 left")
    await expect
      .element(meter)
      .toHaveAttribute(
        "aria-valuetext",
        "54.853658536585367 of 54.853658536585367 credits available. Draft would spend 30, leaving 24.853658536585367.",
      )
    for (const width of [1440, 768, 390]) {
      await page.mark(`Read the credit meter and draft at ${width} pixels`, async () => {
        await page.viewport(width, 900)
        const header = page.getByRole("banner").element().getBoundingClientRect()
        const amount = deduction.element().getBoundingClientRect()
        expect(amount.bottom).toBeLessThanOrEqual(header.bottom)
        expect(amount.right).toBeLessThanOrEqual(header.right)
        expect(meter.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(header.top)
        expect(page.getByRole("main").element().getBoundingClientRect().top).toBeGreaterThanOrEqual(amount.bottom)
      })
    }
  })

  it("should reserve credits once when the HTTP acknowledgement arrives before the plan", async () => {
    const { acknowledge, publishAccepted, requests } = await submitConstruction(worker)
    acknowledge()
    await expect.element(page.getByRole("button", { name: "Submit construction" })).toBeEnabled()
    await expect
      .element(page.getByRole("meter", { name: "Available credits" }))
      .toHaveAttribute("aria-valuetext", "100 of 100 credits available. Draft would spend 30, leaving 70.")
    publishAccepted()
    await expect.element(page.getByRole("button", { name: "Cancel construction" })).toBeEnabled()
    await expect.element(page.getByText("70 credits available")).toBeVisible()
    await expect
      .element(page.getByRole("meter", { name: "Available credits" }))
      .toHaveAttribute("aria-valuetext", "70 of 100 credits available")
    expect(requests.filter((name) => name === "gameplay.getPlayerView")).toHaveLength(1)
  })

  it("should reserve credits once when SSE precedes HTTP and restore missed updates on reconnect", async () => {
    const { acknowledge, publishAccepted, requests, connection, privatePlanning, server } = await submitConstruction(worker)
    const cancel = page.getByRole("button", { name: "Cancel construction" })
    publishAccepted()
    await expect.element(cancel).toBeDisabled()
    const meter = page.getByRole("meter", { name: "Available credits" })
    await expect.element(meter).toHaveAttribute("aria-valuetext", "70 of 100 credits available")
    acknowledge()
    await expect.element(cancel).toBeEnabled()
    await expect.element(page.getByText("70 credits available")).toBeVisible()
    await page.mark("Ignore private snapshots for another game, player or turn", async () => {
      const other = createPlayerStub({ id: "00000000-0000-4000-8000-000000000002" })
      connection.send({ ...privatePlanning, gameId: GameIdSchema.parse(2) })
      connection.send({ ...privatePlanning, playerId: other.id })
      connection.send({ ...privatePlanning, turn: 1 })
      await page.getByRole("button", { name: "Hex 1, Command center" }).click()
      await expect.element(page.getByText("70 credits available")).toBeVisible()
    })
    await page.mark("Catch up on a missed cancellation after reconnect", async () => {
      connection.close()
      server.snapshot = privatePlanning
      await expect.poll(() => connection.count).toBe(2)
      await expect.element(page.getByText("100 credits available")).toBeVisible()
      await expect.element(meter).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
    })
    await page.mark("Cancel an accepted order and change the mine setting without loading the world", async () => {
      publishAccepted()
      await cancel.click()
      await expect.element(page.getByText("100 credits available")).toBeVisible()
      await expect.element(meter).toHaveAttribute("aria-valuetext", "100 of 100 credits available")
      await page.getByRole("button", { name: "Hex 4, Mine" }).click()
      const output = page.getByRole("combobox", { name: "Mine output" })
      await output.selectOptions("public")
      await expect.element(output).toHaveValue("public")
      await expect.element(output).toBeEnabled()
      expect(requests.filter((name) => name === "gameplay.getPlayerView")).toHaveLength(1)
    })
  })
})

async function submitConstruction(
  worker: ReturnType<typeof setupBrowserApiWorker>,
  settled = "100",
): Promise<{
  acknowledge: () => void
  publishAccepted: () => void
  requests: string[]
  connection: { count: number; send: (snapshot: PrivatePlanningState) => void; close: () => void }
  privatePlanning: PrivatePlanningState
  server: { snapshot: PrivatePlanningState }
}> {
  const planet = observedPlanetStub({ ownerPlayerId: createPlayerStub().id, area: 5 })
  const context = createPlayGameContextStub({ galaxy: { systems: [{ star: createStarStub(), planets: [planet] }] } })
  const { playerView, privatePlanning } = context
  playerView.player.creditBalanceExact = settled
  playerView.player.creditBalance = Number(settled)
  Assert.isDefined(privatePlanning)
  privatePlanning.turn = 2
  playerView.turn = 2
  context.turnState.turn = 2
  const center = createBuildingStub({ planetId: planet.id })
  const mine = createBuildingStub({ planetId: planet.id, type: BuildingType.MINE, site: 3 })
  playerView.buildings.push(center, mine)
  const accepted = AcceptedOrderSchema.parse({
    gameId: playerView.gameId,
    playerId: playerView.player.id,
    turn: 2,
    id: crypto.randomUUID(),
    payload: { type: "construction", buildingId: center.id, site: 1, buildingType: BuildingType.TRADE_CENTER },
  })
  const httpReply = Promise.withResolvers<true>()
  const requestBody = Promise.withResolvers<unknown>()
  const server = { snapshot: privatePlanning }
  const requests: string[] = []
  const connection = { count: 0, send: (_snapshot: PrivatePlanningState): void => {}, close: (): void => {} }
  worker.use(
    sse<{ connected: string; message: string }>("*/trpc/gameplay.privatePlanningState", ({ client }) => {
      connection.count++
      connection.send = (data): void => {
        client.send({ data: JSON.stringify(data) })
      }
      connection.close = (): void => {
        client.close()
      }
      client.send({ retry: 20 })
      client.send({ event: "connected", data: "{}" })
      connection.send(server.snapshot)
    }),
    sse<{ connected: string; message: string }>("*/trpc/gameplay.turnState", ({ client }) => {
      client.send({ event: "connected", data: "{}" })
      client.send({ data: JSON.stringify({ ...context.turnState, turnEndsAt: new Date(Date.now() + 86_400_000).toISOString() }) })
    }),
    http.get(/\/trpc\//, ({ request }) => {
      const procedures = new URL(request.url).pathname.slice("/trpc/".length).split(",")
      requests.push(...procedures)
      return HttpResponse.json(
        procedures.map((procedure) => ({ result: { data: procedure === "games.getDetails" ? context.gameDetails : playerView } })),
      )
    }),
    http.post("*/trpc/gameplay.submitOrder", async ({ request }) => {
      requestBody.resolve(await request.json())
      await httpReply.promise
      return HttpResponse.json([{ result: { data: accepted } }])
    }),
    http.post("*/trpc/gameplay.cancelOrder", () => {
      server.snapshot = { ...server.snapshot, orders: [] }
      connection.send(server.snapshot)
      return HttpResponse.json([{ result: {} }])
    }),
    http.post("*/trpc/gameplay.setMineOutput", () => {
      server.snapshot = { ...server.snapshot, settings: { mineOutputs: [{ mineId: mine.id, output: "public" }] } }
      connection.send(server.snapshot)
      return HttpResponse.json([{ result: {} }])
    }),
  )
  await renderApplicationPage(
    <LoggerProvider logger={Logger.get()}>
      <PlayGameLayout gameId={playerView.gameId} />
    </LoggerProvider>,
    undefined,
    <PlanetPage planetId={planet.id} />,
  )
  const submit = page.getByRole("button", { name: "Submit construction" })
  await page.mark("Select a hex and draft a trade center from the cached world", async () => {
    await page.getByRole("button", { name: "Hex 2, Empty" }).click()
    await page.getByRole("combobox", { name: "Building to construct" }).selectOptions(BuildingType.TRADE_CENTER)
    await expect
      .element(page.getByRole("meter", { name: "Available credits" }))
      .toHaveAttribute("aria-valuetext", expect.stringContaining("Draft would spend 30"))
    expect(requests.toSorted()).toStrictEqual(["gameplay.getPlayerView", "games.getDetails"])
  })
  await submit.click()
  await expect.element(submit).toBeDisabled()
  expect(await requestBody.promise).toStrictEqual({ 0: { gameId: playerView.gameId, turn: 2, payload: accepted.payload } })
  return {
    acknowledge: () => {
      httpReply.resolve(true)
    },
    publishAccepted: () => {
      server.snapshot = { ...privatePlanning, orders: [accepted] }
      connection.send(server.snapshot)
    },
    requests,
    connection,
    privatePlanning,
    server,
  }
}
