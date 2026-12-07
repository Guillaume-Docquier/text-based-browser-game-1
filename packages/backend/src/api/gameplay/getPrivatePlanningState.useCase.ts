import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { GetTurnStateError } from "./getTurnState.error.ts"
import type { PlanningAudience, PrivatePlanningState } from "./PrivatePlanningState.ts"
import { SnapshotSubscriptions } from "./SnapshotSubscriptions.ts"

export class GetPrivatePlanningStateUseCase extends SnapshotSubscriptions<
  PlanningAudience,
  Result<PrivatePlanningState, GetTurnStateError>
> {
  public constructor({ gameplayRepository, logger }: { gameplayRepository: GameplayRepository; logger: Logger }) {
    super(
      ({ gameId, turn, playerId }) => JSON.stringify([gameId, turn, playerId]),
      async (audience) => {
        const read = await Result.tryCatch(gameplayRepository.getPrivatePlanningState(audience))
        if (Result.isFailure(read)) {
          logger.error("Could not read private planning state", { ...audience, error: read.error })
          return Result.Failure("UNKNOWN")
        }
        return read.value === undefined ? Result.Failure("TURN_NOT_FOUND") : Result.Success(read.value)
      },
    )
  }
}
