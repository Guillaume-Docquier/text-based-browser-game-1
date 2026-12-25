import type { Result } from "@guillaume-docquier/tools-ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { SnapshotSubscriptions } from "#api/subscriptions/SnapshotSubscriptions.ts"
import type { GameplayRepository } from "../gameplay.repository.ts"
import type { GetOrdersError } from "./getOrders.error.ts"
import type { GetOrdersQuery } from "./getOrders.query.ts"
import type { OrdersForTurn } from "./OrdersForTurn.ts"

export class GetOrdersUseCase {
  private readonly gameplayRepository: GameplayRepository
  private readonly subscriptions = new SnapshotSubscriptions<string, Result<OrdersForTurn, GetOrdersError>>()

  public constructor({ gameplayRepository }: { gameplayRepository: GameplayRepository }) {
    this.gameplayRepository = gameplayRepository
  }

  public execute(
    { gameId }: GetOrdersQuery,
    { playerId }: { playerId: PlayerId },
    signal?: AbortSignal,
  ): AsyncGenerator<Result<OrdersForTurn, GetOrdersError>> {
    return this.subscriptions.subscribe(
      `${gameId}/${playerId}`,
      async () => await this.gameplayRepository.getOrders({ gameId, playerId }),
      signal,
    )
  }

  public async refresh({ gameId, playerId }: { gameId: GameId; playerId?: PlayerId | undefined }): Promise<void> {
    if (playerId === undefined) {
      this.subscriptions.refreshMatching((key) => key.startsWith(`${gameId}/`))
    } else {
      await this.subscriptions.refresh(`${gameId}/${playerId}`)
    }
  }

  public listenerReady(): void {
    this.subscriptions.listenerReady()
  }
}
