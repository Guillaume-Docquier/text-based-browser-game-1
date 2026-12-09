import type { Result } from "@guillaume-docquier/tools-ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import { SnapshotSubscriptions } from "../subscriptions/SnapshotSubscriptions.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { GetTurnStateError } from "./getTurnState.error.ts"
import type { GetTurnStateQuery } from "./getTurnState.query.ts"
import type { TurnState } from "./TurnState.ts"

export class GetTurnStateUseCase {
  public readonly subscriptions = new SnapshotSubscriptions<GameId, Result<TurnState, GetTurnStateError>>()
  private readonly gameplayRepository: GameplayRepository

  public constructor({ gameplayRepository }: { gameplayRepository: GameplayRepository }) {
    this.gameplayRepository = gameplayRepository
  }

  public execute({ gameId }: GetTurnStateQuery, signal?: AbortSignal): AsyncGenerator<Result<TurnState, GetTurnStateError>> {
    return this.subscriptions.subscribe(gameId, async () => await this.gameplayRepository.getTurnState({ gameId }), signal)
  }
}
