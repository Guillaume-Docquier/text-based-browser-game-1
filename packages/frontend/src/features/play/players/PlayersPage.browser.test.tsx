import { Assert } from "@guillaume-docquier/tools-ts"
import { describe, expect, it, vi } from "vitest"
import { page } from "vitest/browser"
import { renderApplicationPage } from "@/testing/renderApplicationPage.tsx"
import { createPlayGameContextStub } from "../PlayContext.stub.ts"
import { PlayGameContextProvider } from "../PlayContext.tsx"
import { PlayersPage } from "./PlayersPage.tsx"

describe("PlayersPage", () => {
  it("should meet RSLT-0001 When a solo player completes the swarm, show that player as first with the same score breakdown. When turn 100 ends without completion, show a shared loss for all participants.", async () => {
    const solo = createPlayGameContextStub()
    const id = solo.playerView.player.id
    solo.gameDetails.status = "ENDED"
    solo.turnState.turnStatus = "COMPLETED"
    solo.playerView.swarm = { progress: 12, target: 12 }
    solo.playerView.ending = { outcome: "SUCCESS", turn: 5 }
    solo.playerView.turn = 5
    solo.turnState.turn = 5
    solo.playerView.scores[id] = { production: 12, transport: { numerator: "12", denominator: "1" }, refining: 0 }
    solo.playerView.standings = [{ playerId: id, rank: 1, total: { numerator: "24", denominator: "1" } }]
    const winner = await renderApplicationPage(
      <PlayGameContextProvider {...solo}>
        <PlayersPage />
      </PlayGameContextProvider>,
    )
    await expect
      .element(page.getByRole("table", { name: "Final standings" }).getByRole("row", { name: /1st Alice .*Winner 12 12.00 0 24.00/ }))
      .toBeVisible()
    await winner.unmount()

    const timeout = createPlayGameContextStub()
    timeout.gameDetails.status = "ENDED"
    timeout.turnState.turnStatus = "COMPLETED"
    timeout.turnState.turn = 100
    timeout.playerView.turn = 100
    timeout.playerView.ending = { outcome: "LOSS", turn: 100 }
    await renderApplicationPage(
      <PlayGameContextProvider {...timeout}>
        <PlayersPage />
      </PlayGameContextProvider>,
    )
    await expect.element(page.getByText("All players share the loss. The swarm was unfinished after turn 100.")).toBeVisible()
    await expect.element(page.getByRole("table", { name: "Final standings" })).not.toBeInTheDocument()
  })

  it("should disable readiness at the deadline even if the last turn state is still collecting actions", async ({ onTestFinished }) => {
    const data = createPlayGameContextStub()
    vi.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z"), toFake: ["Date", "setTimeout", "clearTimeout"], shouldAdvanceTime: true })
    onTestFinished(() => {
      vi.useRealTimers()
    })
    await renderApplicationPage(
      <PlayGameContextProvider {...data}>
        <PlayersPage />
      </PlayGameContextProvider>,
    )
    const ready = page.getByRole("button", { name: "Ready", exact: true })
    await expect.element(ready).toBeEnabled()
    Assert.isTrue(data.turnState.turnEndsAt !== null)
    await vi.advanceTimersByTimeAsync(Date.parse(data.turnState.turnEndsAt) - Date.now())
    await expect.element(ready).toBeDisabled()
  })
})
