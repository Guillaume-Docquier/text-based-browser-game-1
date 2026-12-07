import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { shipbuildProblem, SHIPBUILD_COST } from "shared/domain/world/buildings/ShipbuildOrder.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import type { OpenPlanningTurn } from "./gameplay.repository.ts"
import { PlanningOrderUseCase, type PlanningDependencies } from "./PlanningOrderUseCase.ts"
import type { ShipbuildCommand } from "./shipbuild.command.ts"
import { ShipbuildRollbackError, type ShipbuildError } from "./shipbuild.error.ts"

type Submission = Extract<ShipbuildCommand, { action: "submit" }>

export class ShipbuildUseCase extends PlanningOrderUseCase<Submission, ShipbuildError> {
  public constructor(deps: PlanningDependencies) {
    super(deps, {
      kind: "shipbuild",
      scope: "shipbuild-use-case",
      failureMessage: "Could not update shipbuilding plan",
      RollbackError: ShipbuildRollbackError,
    })
  }

  protected async submit(locked: OpenPlanningTurn, command: Submission, playerId: PlayerId, tx: Transaction): Promise<void> {
    const { yardId, type } = command
    const { yard, orders, available } = await this.gameplayRepository.getShipbuildInputs(locked, playerId, yardId, type, tx)
    if (yard === undefined) {
      throw new ShipbuildRollbackError("NO_SHIPYARD")
    }
    const problem = shipbuildProblem(yardId, orders, available, type)
    if (problem !== undefined) {
      throw new ShipbuildRollbackError(problem)
    }
    await this.gameplayRepository.submitShipbuild(locked, { playerId, yardId, type, cost: SHIPBUILD_COST[type] }, tx)
  }
}
