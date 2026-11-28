import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canReleaseItems } from "shared/domain/world/ReleaseOrder.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import type { OpenPlanningTurn } from "./gameplay.repository.ts"
import { PlanningOrderUseCase, type PlanningDependencies } from "./PlanningOrderUseCase.ts"
import type { ReleaseItemsCommand } from "./releaseItems.command.ts"
import { ReleaseItemsRollbackError, type ReleaseItemsError } from "./releaseItems.error.ts"

type Submission = Extract<ReleaseItemsCommand, { action: "submit" }>

export class ReleaseItemsUseCase extends PlanningOrderUseCase<Submission, ReleaseItemsError> {
  public constructor(deps: PlanningDependencies) {
    super(deps, {
      kind: "release",
      scope: "release-items-use-case",
      failureMessage: "Could not update stockpile release",
      RollbackError: ReleaseItemsRollbackError,
    })
  }

  protected async submit(locked: OpenPlanningTurn, command: Submission, playerId: PlayerId, tx: Transaction): Promise<void> {
    const selection = { playerId, planetId: command.planetId, itemIds: command.itemIds }
    const { owner, items, committed } = await this.gameplayRepository.getReleaseInputs(locked, selection, tx)
    if (!canReleaseItems(selection, { owner, turn: locked.turn, items, committed })) {
      throw new ReleaseItemsRollbackError("SELECTION_UNAVAILABLE")
    }
    await this.gameplayRepository.submitRelease(locked, selection, tx)
  }
}
