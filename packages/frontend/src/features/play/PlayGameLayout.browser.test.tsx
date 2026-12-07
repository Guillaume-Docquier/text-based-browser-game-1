import { Assert, Logger } from "@guillaume-docquier/tools-ts"
import { http, HttpResponse } from "msw"
import { sse } from "msw/sse"
import { describe, expect, it } from "vitest"
import { page } from "vitest/browser"
import { LoggerProvider } from "@/lib/LoggerContext.tsx"
import { setupBrowserApiWorker } from "@/testing/browserApiWorker.ts"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { createPlayGameContextStub } from "./PlayContext.stub.ts"
import { PlayGameLayout } from "./PlayGameLayout.tsx"

describe("PlayGameLayout", () => {
  const worker = setupBrowserApiWorker()

  it("should reuse the world across readiness updates and wait for a matching world after a turn change", async () => {
    const { gameDetails, playerView, turnState } = createPlayGameContextStub()
    const { state, nextWorld, sendSnapshot, disconnect } = serveGameUpdates(worker, { gameDetails, playerView, turnState })
    await renderApplicationPage(
      <LoggerProvider logger={Logger.get()}>
        <PlayGameLayout gameId={gameDetails.id} />
      </LoggerProvider>,
    )
    const lockIn = page.getByRole("button", { name: "Lock in", exact: true })
    const cancel = page.getByRole("button", { name: "Cancel lock in" })

    await page.mark("Receive an older initial world and wait for the matching world", async () => {
      await expect.poll(() => state.connections).toBe(1)
      sendSnapshot()
      await expect.element(lockIn).toBeDisabled()
      await expect.poll(() => state.worldRequests).toBe(2)
      state.liveTurn = 3
      sendSnapshot()
      await expect.element(page.getByText("Turn 3", { exact: true })).toBeVisible()
      await expect.element(lockIn).toBeDisabled()
      expect(state.worldRequests).toBe(2)
      nextWorld.resolve(3)
      await expect.element(lockIn).toBeEnabled()
    })
    await page.mark("Lock in on turn 3 after a delayed turn 2 snapshot", async () => {
      state.liveTurn = 2
      sendSnapshot()
      state.liveTurn = 3
      await lockIn.click()
      await expect.element(cancel).toBeEnabled()
      expect(state.readinessRequest).toStrictEqual({ 0: { gameId: playerView.gameId, turn: 3, isReady: true } })
      expect(state.worldRequests).toBe(2)
    })
    await page.mark("Receive updated readiness on the same turn without loading the world again", async () => {
      disconnect()
      await expect.poll(() => state.connections).toBe(2)
      state.isReady = false
      sendSnapshot()
      await expect.element(lockIn).toBeEnabled()
      expect(state.worldRequests).toBe(2)
    })
    await page.mark("Reconnect after several turns and fetch the current world once", async () => {
      disconnect()
      state.liveTurn = 8
      await expect.poll(() => state.connections).toBe(3)
      sendSnapshot()
      await expect.element(page.getByText("Turn 8", { exact: true })).toBeVisible()
      await expect.element(lockIn).toBeEnabled()
      expect(state.worldRequests).toBe(3)
    })
    await page.mark("Receive the final world while the turn number stays the same", async () => {
      state.ending = { outcome: "SUCCESS", turn: 8 }
      const id = playerView.player.id
      state.scores = { [id]: { production: 13, transport: { numerator: "13", denominator: "1" }, refining: 0 } }
      state.standings = [{ playerId: id, rank: 1, total: { numerator: "26", denominator: "1" } }]
      state.swarm = { progress: 13, target: 12 }
      state.turnStatus = "COMPLETED"
      sendSnapshot()
      await expect.element(page.getByRole("heading", { name: "Shared success" })).toBeVisible()
      await expect.element(page.getByText("Final turn 8 · Swarm progress 13 / 12")).toBeVisible()
      await expect
        .element(page.getByRole("link", { name: "View final standings" }))
        .toHaveAttribute("href", `/games/${gameDetails.id}/play/players`)
      expect(state.worldRequests).toBe(4)
    })
  })
})

type GameData = ReturnType<typeof createPlayGameContextStub>
type LiveGameUpdates = Pick<GameData["playerView"], "scores" | "standings" | "ending" | "swarm"> &
  Pick<GameData["turnState"], "turnStatus"> & {
    worldRequests: number
    liveTurn: number
    isReady: boolean
    readinessRequest: unknown
    connections: number
  }

function serveGameUpdates(
  worker: ReturnType<typeof setupBrowserApiWorker>,
  { gameDetails, playerView, turnState }: Pick<ReturnType<typeof createPlayGameContextStub>, "gameDetails" | "playerView" | "turnState">,
): { state: LiveGameUpdates; nextWorld: PromiseWithResolvers<number>; sendSnapshot: () => void; disconnect: () => void } {
  const turnEndsAt = new Date(Date.now() + 86_400_000).toISOString()
  const nextWorld = Promise.withResolvers<number>()
  const worlds = [Promise.resolve(1), nextWorld.promise, Promise.resolve(8), Promise.resolve(8)]
  let sendSnapshot: () => void
  let disconnect: () => void
  const state: LiveGameUpdates = {
    worldRequests: 0,
    liveTurn: 2,
    scores: playerView.scores,
    standings: playerView.standings,
    ending: playerView.ending,
    swarm: playerView.swarm,
    turnStatus: turnState.turnStatus,
    isReady: false,
    readinessRequest: undefined,
    connections: 0,
  }

  const queries: Record<string, () => unknown> = {
    "games.getDetails": () => gameDetails,
    "gameplay.getPlayerView": async () => {
      const world = worlds[state.worldRequests++]
      Assert.isDefined(world)
      return {
        ...playerView,
        turn: await world,
        ending: state.ending,
        scores: state.scores,
        standings: state.standings,
        swarm: state.swarm,
      }
    },
  }
  worker.use(
    sse<{ connected: string; message: string }>("*/trpc/gameplay.privatePlanningState", ({ client }) => {
      client.send({ event: "connected", data: "{}" })
      client.send({
        data: JSON.stringify({
          gameId: playerView.gameId,
          playerId: playerView.player.id,
          turn: state.liveTurn,
          orders: [],
          settings: { mineOutputs: [] },
        }),
      })
    }),
    sse<{ connected: string; message: string }>("*/trpc/gameplay.turnState", ({ client }) => {
      state.connections++
      disconnect = (): void => {
        client.close()
      }
      sendSnapshot = (): void => {
        client.send({
          data: JSON.stringify({
            ...turnState,
            turn: state.liveTurn,
            turnStatus: state.turnStatus,
            turnEndsAt,
            readinessByPlayerId: { [playerView.player.id]: state.isReady },
          }),
        })
      }
      client.send({ retry: 20 })
      client.send({ event: "connected", data: "{}" })
    }),
    http.get(/\/trpc\//, async ({ request }) => {
      const procedures = new URL(request.url).pathname.slice("/trpc/".length).split(",")
      const results = await Promise.all(
        procedures.map(async (procedure) => {
          const query = queries[procedure]
          Assert.isDefined(query)
          return { result: { data: await query() } }
        }),
      )
      return HttpResponse.json(results)
    }),
    http.post("*/trpc/gameplay.updateReadiness", async ({ request }) => {
      state.readinessRequest = await request.json()
      state.isReady = true
      sendSnapshot()
      return HttpResponse.json([{ result: {} }])
    }),
  )

  return {
    state,
    nextWorld,
    sendSnapshot: () => {
      sendSnapshot()
    },
    disconnect: () => {
      disconnect()
    },
  }
}
