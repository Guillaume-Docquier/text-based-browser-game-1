import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import type { OpenPlanningTurn } from "./gameplay.repository.ts"
import { PlanningOrderUseCase, type PlanningDependencies } from "./PlanningOrderUseCase.ts"
import type { RefineItemsCommand } from "./refineItems.command.ts"
import { RefineItemsRollbackError, type RefineItemsError } from "./refineItems.error.ts"

type Submission = Extract<RefineItemsCommand, { action: "submit" }>

export class RefineItemsUseCase extends PlanningOrderUseCase<Submission, RefineItemsError> {
  public constructor(deps: PlanningDependencies) {
    super(deps, {
      kind: "refine",
      scope: "refine-items-use-case",
      failureMessage: "Could not update refinement order",
      RollbackError: RefineItemsRollbackError,
    })
  }

  protected async submit(locked: OpenPlanningTurn, command: Submission, playerId: PlayerId, tx: Transaction): Promise<void> {
    const { planetId, refineryId, itemIds, output } = command
    if (
      !(await this.gameplayRepository.acceptsInventoryOrder(
        locked,
        playerId,
        { type: "refining", buildingId: refineryId, itemIds, output },
        { kind: "planet", id: planetId },
        tx,
      ))
    ) {
      throw new RefineItemsRollbackError("SELECTION_UNAVAILABLE")
    }
    await this.gameplayRepository.submitRefine(locked, { playerId, refineryId, planetId, itemIds, output }, tx)
  }
}
