import type { GameId } from "shared/domain/games/GameId.ts"
import { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import { OrderType } from "shared/domain/orders/OrderType.ts"
import { BuildingType } from "shared/domain/world/buildings/BuildingType.ts"
import { AreaNumber } from "shared/domain/world/planets/AreaNumber.ts"
import { PlanetId } from "shared/domain/world/planets/PlanetId.ts"
import { expect } from "vitest"
import type { Database } from "#lib/db/createDb.ts"
import type { AuthenticatedApiClient } from "#testing/ApiClient.ts"
import { createTurnProcessorStub } from "#turn-processing/TurnProcessor.stub.ts"
import type { SubmitOrderCommand } from "../submitOrder/submitOrder.command.ts"
import { homePlanet } from "./homePlanet.ts"

type BuildCommand = Extract<SubmitOrderCommand, { type: typeof OrderType.BUILD_STRUCTURE }>

export async function buildMine(player: AuthenticatedApiClient, gameId: GameId): Promise<BuildCommand> {
  const view = await player.client.gameplay.getPlayerView.query({ gameId })
  const home = homePlanet(view)
  return {
    gameId,
    turn: TurnNumber.create(1),
    type: OrderType.BUILD_STRUCTURE,
    planetId: PlanetId.create(home.id),
    area: AreaNumber.create(3),
    buildingType: BuildingType.MINE,
  }
}

export async function buildSecondCommandCenter(player: AuthenticatedApiClient, order: BuildCommand, db: Database): Promise<void> {
  await player.client.gameplay.submitOrder.mutate({ ...order, buildingType: BuildingType.COMMAND_CENTER })
  await player.client.gameplay.updateReadiness.mutate({ gameId: order.gameId, turn: order.turn, isReady: true })
  const { turnProcessor } = await createTurnProcessorStub({ db })
  expect(await turnProcessor.processNextDueTurn()).toBe("processed")
}
