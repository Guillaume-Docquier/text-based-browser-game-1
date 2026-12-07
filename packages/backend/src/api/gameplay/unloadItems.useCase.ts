import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import type { OpenPlanningTurn } from "./gameplay.repository.ts"
import { PlanningOrderUseCase, type PlanningDependencies } from "./PlanningOrderUseCase.ts"
import type { UnloadItemsCommand } from "./unloadItems.command.ts"
import { UnloadItemsRollbackError, type UnloadItemsError } from "./unloadItems.error.ts"

type Submission = Extract<UnloadItemsCommand, { action: "submit" }>

export class UnloadItemsUseCase extends PlanningOrderUseCase<Submission, UnloadItemsError> {
  public constructor(deps: PlanningDependencies) {
    super(deps, {
      kind: "unload",
      scope: "unload-items-use-case",
      failureMessage: "Could not update cargo order",
      RollbackError: UnloadItemsRollbackError,
    })
  }

  protected async submit(locked: OpenPlanningTurn, command: Submission, playerId: PlayerId, tx: Transaction): Promise<void> {
    const { destination, shipId, itemIds, output } = command
    if (
      !(await this.gameplayRepository.acceptsInventoryOrder(locked, playerId, { type: "unload", shipId, itemIds, output }, destination, tx))
    ) {
      throw new UnloadItemsRollbackError("SELECTION_UNAVAILABLE")
    }
    await this.gameplayRepository.submitUnload(locked, { playerId, shipId, destination, itemIds, output }, tx)
  }
}
