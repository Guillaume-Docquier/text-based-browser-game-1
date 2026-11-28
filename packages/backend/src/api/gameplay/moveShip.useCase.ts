import { canAfford } from "shared/domain/games/credits.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { quoteTravel, type BodyRef, type TravelBody } from "shared/domain/world/ships/travel.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import type { OpenPlanningTurn } from "./gameplay.repository.ts"
import type { MoveShipCommand } from "./moveShip.command.ts"
import { MoveShipRollbackError, type MoveShipError } from "./moveShip.error.ts"
import { PlanningOrderUseCase, type PlanningDependencies } from "./PlanningOrderUseCase.ts"

type Submission = Extract<MoveShipCommand, { action: "submit" }>

export class MoveShipUseCase extends PlanningOrderUseCase<Submission, MoveShipError> {
  public constructor(deps: PlanningDependencies) {
    super(deps, {
      kind: "move",
      scope: "move-ship-use-case",
      failureMessage: "Could not update ship move",
      RollbackError: MoveShipRollbackError,
    })
  }

  protected async submit(locked: OpenPlanningTurn, command: Submission, playerId: PlayerId, tx: Transaction): Promise<void> {
    const { ship, origin, availableCredits, reserved } = await this.gameplayRepository.getMoveInputs(locked, playerId, command.shipId, tx)
    if (ship === undefined || origin === undefined || reserved) {
      throw new MoveShipRollbackError("SHIP_UNAVAILABLE")
    }
    const body = await this.gameplayRepository.getTravelBody(locked.gameId, command.destination, tx)
    const destination = requireDistinctDestination(origin, body)
    const route = quoteTravel(
      origin,
      destination,
      ship,
      ship.cargo.map((item) => item.mass),
    )
    if (!canAfford(availableCredits, route.cost)) {
      throw new MoveShipRollbackError("INSUFFICIENT_CREDITS")
    }
    await this.gameplayRepository.submitMove(locked, { playerId, shipId: ship.id, route }, tx)
  }
}

function requireDistinctDestination(origin: BodyRef, destination: TravelBody | undefined): TravelBody {
  if (destination === undefined) {
    throw new MoveShipRollbackError("DESTINATION_UNAVAILABLE")
  }
  if (destination.kind === origin.kind && destination.id === origin.id) {
    throw new MoveShipRollbackError("DESTINATION_UNAVAILABLE")
  }
  return destination
}
