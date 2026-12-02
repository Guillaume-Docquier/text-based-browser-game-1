import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canUnload } from "shared/domain/world/ships/UnloadOrder.ts"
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
    const { shipId, destination, itemIds, pile } = command
    const order = { shipId, destination, itemIds, pile, playerId }
    const { ship, owner, reserved } = await this.gameplayRepository.getUnloadInputs(locked, order, tx)
    if (reserved || !canUnload(order, playerId, ship, owner)) {
      throw new UnloadItemsRollbackError("SELECTION_UNAVAILABLE")
    }
    await this.gameplayRepository.submitUnload(locked, order, tx)
  }
}
