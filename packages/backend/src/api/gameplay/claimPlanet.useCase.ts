import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canClaimPlanet } from "shared/domain/world/ships/ClaimOrder.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import type { ClaimPlanetCommand } from "./claimPlanet.command.ts"
import { ClaimPlanetRollbackError, type ClaimPlanetError } from "./claimPlanet.error.ts"
import type { OpenPlanningTurn } from "./gameplay.repository.ts"
import { PlanningOrderUseCase, type PlanningDependencies } from "./PlanningOrderUseCase.ts"

type Submission = Extract<ClaimPlanetCommand, { action: "submit" }>

export class ClaimPlanetUseCase extends PlanningOrderUseCase<Submission, ClaimPlanetError> {
  public constructor(deps: PlanningDependencies) {
    super(deps, {
      kind: "claim",
      scope: "claim-planet-use-case",
      failureMessage: "Could not update planet claim",
      RollbackError: ClaimPlanetRollbackError,
    })
  }

  protected async submit(locked: OpenPlanningTurn, command: Submission, playerId: PlayerId, tx: Transaction): Promise<void> {
    const { ship, planet, reserved } = await this.gameplayRepository.getClaimInputs(
      locked,
      { playerId, shipId: command.shipId, planetId: command.planetId },
      tx,
    )
    if (ship === undefined || planet === undefined) {
      throw new ClaimPlanetRollbackError("CLAIM_UNAVAILABLE")
    }
    if (reserved || !canClaimPlanet(ship, planet, playerId)) {
      throw new ClaimPlanetRollbackError("CLAIM_UNAVAILABLE")
    }
    await this.gameplayRepository.submitClaim(locked, { playerId, shipId: command.shipId, planetId: command.planetId }, tx)
  }
}
