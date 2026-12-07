import { Assert } from "@guillaume-docquier/tools-ts"
import { planTurn, type TurnPlan } from "shared/turn-planning/planTurn.ts"
import type { PlayerView } from "#api/gameplay/PlayerView.ts"
import type { AuthenticatedApiClient } from "./ApiClient.ts"
import { readPrivatePlanningState } from "./readPrivatePlanningState.ts"

export async function readTurnPlan(client: AuthenticatedApiClient["client"], view: PlayerView): Promise<TurnPlan> {
  const { gameId, turn } = view
  Assert.isTrue(turn !== null)
  const { orders, playerId } = await readPrivatePlanningState(client, { gameId, turn })
  const systems = view.galaxy.systems
  return planTurn(
    {
      gameId,
      turn,
      playerId,
      balance: view.player.creditBalanceExact,
      buildings: view.buildings,
      ships: view.ships,
      planets: systems.flatMap(({ planets }) => planets.flatMap((planet) => (planet.observation === "current" ? [planet] : []))),
      items: [...view.warehouses.colonies.flatMap(({ items }) => items), ...view.ships.flatMap(({ cargo }) => cargo)],
      bodies: systems.flatMap(({ star, planets }) => [
        { ...star, kind: "star" as const },
        ...planets.map((planet) => ({ ...planet, kind: "planet" as const })),
      ]),
    },
    orders,
  )
}
