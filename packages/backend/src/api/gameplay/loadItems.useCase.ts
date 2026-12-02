import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canLoadAt, loadSelection } from "shared/domain/world/ships/LoadOrder.ts"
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
    const selection = { playerId, planetId: command.planetId, itemIds: command.itemIds }
    const { ship, owner, items, committed, reserved } = await this.gameplayRepository.getLoadInputs(locked, selection, command.shipId, tx)
    if (reserved || ship === undefined || !canLoadAt(ship, playerId, command.planetId, owner)) {
      throw new LoadItemsRollbackError("SELECTION_UNAVAILABLE")
    }
    const chosen = loadSelection(command.itemIds, command.planetId, owner === playerId, locked.turn, items, committed, ship.freeSlots)
    if (chosen === undefined) {
      throw new LoadItemsRollbackError("SELECTION_UNAVAILABLE")
    }
    await this.gameplayRepository.submitLoad(locked, { playerId, shipId: ship.id, planetId: command.planetId, items: chosen }, tx)
  }
}
