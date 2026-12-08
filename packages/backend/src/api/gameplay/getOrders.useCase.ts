import type { Result } from "@guillaume-docquier/tools-ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { GetOrdersError } from "./getOrders.error.ts"
import type { GetOrdersQuery } from "./getOrders.query.ts"
import type { PlayerOrders } from "./PlayerOrders.ts"
import { SnapshotSubscriptions } from "./SnapshotSubscriptions.ts"

export class GetOrdersUseCase {
  private readonly subscriptions = new SnapshotSubscriptions<string, Result<PlayerOrders, GetOrdersError>>()
  private readonly gameplayRepository: GameplayRepository

  public constructor({ gameplayRepository }: { gameplayRepository: GameplayRepository }) {
    this.gameplayRepository = gameplayRepository
  }

  public execute(
    { gameId }: GetOrdersQuery,
    { playerId }: { playerId: PlayerId },
    signal?: AbortSignal,
  ): AsyncGenerator<Result<PlayerOrders, GetOrdersError>> {
    return this.subscriptions.subscribe(
      `${gameId}/${playerId}`,
      async () => await this.gameplayRepository.getOrders({ gameId, playerId }),
      signal,
    )
  }

  public refresh({ gameId, playerId }: { gameId: GameId; playerId?: PlayerId | undefined }): void {
    if (playerId === undefined) {
      this.subscriptions.refreshMatching((key) => key.startsWith(`${gameId}/`))
    } else {
      void this.subscriptions.refresh(`${gameId}/${playerId}`)
    }
  }

  public listenerReady(): void {
    this.subscriptions.listenerReady()
  }
}
