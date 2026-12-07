import type { Result } from "@guillaume-docquier/tools-ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { GetTurnStateError } from "./getTurnState.error.ts"
import { SnapshotSubscriptions } from "./SnapshotSubscriptions.ts"
import type { TurnState } from "./TurnState.ts"

export class GetTurnStateUseCase extends SnapshotSubscriptions<GameId, Result<TurnState, GetTurnStateError>> {
  public constructor({ gameplayRepository }: { gameplayRepository: GameplayRepository }) {
    super(String, async (gameId) => await gameplayRepository.getTurnState({ gameId }))
  }
}
