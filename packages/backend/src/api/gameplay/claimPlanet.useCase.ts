import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { canClaimPlanet } from "shared/domain/world/ships/ClaimOrder.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { ClaimPlanetCommand } from "./claimPlanet.command.ts"
import { ClaimPlanetRollbackError, type ClaimPlanetError } from "./claimPlanet.error.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"

export class ClaimPlanetUseCase {
  private readonly gameplayRepository: GameplayRepository
  private readonly createTransaction: CreateTransaction
  private readonly logger: Logger
  public constructor({
    gameplayRepository,
    createTransaction,
    logger,
  }: {
    gameplayRepository: GameplayRepository
    createTransaction: CreateTransaction
    logger: Logger
  }) {
    this.gameplayRepository = gameplayRepository
    this.createTransaction = createTransaction
    this.logger = logger.child({ scope: "claim-planet-use-case" })
  }
  public async execute(command: ClaimPlanetCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, ClaimPlanetError>> {
    const { gameId, turn } = command
    const outcome = await this.createTransaction(async (tx) => {
      const locked = await this.gameplayRepository.lockOpenTurn({ gameId, turn }, tx)
      if (locked === undefined) {
        throw new ClaimPlanetRollbackError("TURN_NOT_OPEN")
      }
      if (command.action === "cancel") {
        if (!(await this.gameplayRepository.cancelClaim(locked, playerId, command.orderId, tx))) {
          throw new ClaimPlanetRollbackError("ORDER_NOT_FOUND")
        }
        return
      }
      const { ship, planet, reserved } = await this.gameplayRepository.getClaimInputs(
        locked,
        playerId,
        command.shipId,
        command.planetId,
        tx,
      )
      if (ship === undefined || planet === undefined || !canClaimPlanet(ship, planet, playerId) || reserved) {
        throw new ClaimPlanetRollbackError("CLAIM_UNAVAILABLE")
      }
      await this.gameplayRepository.submitClaim(locked, playerId, command.shipId, command.planetId, tx)
    })
    if (Result.isFailure(outcome)) {
      if (outcome.error instanceof ClaimPlanetRollbackError) {
        return Result.Failure(outcome.error.code)
      }
      this.logger.error("Could not update planet claim", { gameId, turn, error: outcome.error })
      return Result.Failure("UNKNOWN")
    }
    return Result.Success(undefined)
  }
}
