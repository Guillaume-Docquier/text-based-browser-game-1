import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import type { OpenPlanningTurn } from "./gameplay.repository.ts"
import type { LoadItemsCommand } from "./loadItems.command.ts"
import { LoadItemsRollbackError, type LoadItemsError } from "./loadItems.error.ts"
import { PlanningOrderUseCase, type PlanningDependencies } from "./PlanningOrderUseCase.ts"

type Submission = Extract<LoadItemsCommand, { action: "submit" }>

export class LoadItemsUseCase extends PlanningOrderUseCase<Submission, LoadItemsError> {
  public constructor(deps: PlanningDependencies) {
    super(deps, {
      kind: "load",
      scope: "load-items-use-case",
      failureMessage: "Could not update cargo order",
      RollbackError: LoadItemsRollbackError,
    })
  }

  protected async submit(locked: OpenPlanningTurn, command: Submission, playerId: PlayerId, tx: Transaction): Promise<void> {
    const { planetId, shipId, itemIds } = command
    if (
      !(await this.gameplayRepository.acceptsInventoryOrder(
        locked,
        playerId,
        { type: "load", shipId, itemIds },
        { kind: "planet", id: planetId },
        tx,
      ))
    ) {
      throw new LoadItemsRollbackError("SELECTION_UNAVAILABLE")
    }
    await this.gameplayRepository.submitLoad(locked, { playerId, shipId, planetId, itemIds }, tx)
  }
}
