import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { constructionProblem, CONSTRUCTION_COST } from "shared/domain/world/buildings/ConstructionOrder.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import type { ConstructionCommand } from "./construction.command.ts"
import { ConstructionRollbackError, type ConstructionError } from "./construction.error.ts"
import type { OpenPlanningTurn } from "./gameplay.repository.ts"
import { PlanningOrderUseCase, type PlanningDependencies } from "./PlanningOrderUseCase.ts"

type Submission = Extract<ConstructionCommand, { action: "submit" }>

export class ConstructionUseCase extends PlanningOrderUseCase<Submission, ConstructionError> {
  public constructor(deps: PlanningDependencies) {
    super(deps, {
      kind: "construction",
      scope: "construction-use-case",
      failureMessage: "Could not update construction plan",
      RollbackError: ConstructionRollbackError,
    })
  }

  protected async submit(locked: OpenPlanningTurn, command: Submission, playerId: PlayerId, tx: Transaction): Promise<void> {
    const { planetId, type, site } = command
    const inputs = await this.gameplayRepository.getConstructionInputs({ ...locked, playerId, planetId }, tx)
    const problem = constructionProblem({ ...inputs, playerId, type, site })
    if (problem !== undefined) {
      throw new ConstructionRollbackError(problem)
    }
    await this.gameplayRepository.submitConstruction(locked, { playerId, planetId, type, site, cost: CONSTRUCTION_COST[type] }, tx)
  }
}
