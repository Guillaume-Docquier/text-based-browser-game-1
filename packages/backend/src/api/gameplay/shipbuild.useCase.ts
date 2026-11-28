import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { shipbuildProblem, SHIPBUILD_COST } from "shared/domain/world/buildings/ShipbuildOrder.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { ShipbuildCommand } from "./shipbuild.command.ts"
import { ShipbuildRollbackError, type ShipbuildError } from "./shipbuild.error.ts"

export class ShipbuildUseCase {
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
    this.logger = logger.child({ scope: "shipbuild-use-case" })
  }

  public async execute(command: ShipbuildCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, ShipbuildError>> {
    const { gameId, turn } = command
    const result = await this.createTransaction(async (tx) => {
      const context = await this.gameplayRepository.lockOpenTurn({ gameId, turn }, tx)
      if (context === undefined) {
        throw new ShipbuildRollbackError("TURN_NOT_OPEN")
      }
      if (command.action === "cancel") {
        const removed = await this.gameplayRepository.cancelShipbuild(context, { playerId, orderId: command.orderId }, tx)
        if (!removed) {
          throw new ShipbuildRollbackError("ORDER_NOT_FOUND")
        }
        return
      }
      const { yardId, type } = command
      const { yard, orders, available } = await this.gameplayRepository.getShipbuildInputs(context, playerId, yardId, tx)
      if (yard === undefined) {
        throw new ShipbuildRollbackError("NO_SHIPYARD")
      }
      const problem = shipbuildProblem(yardId, orders, available, type)
      if (problem !== undefined) {
        throw new ShipbuildRollbackError(problem)
      }
      await this.gameplayRepository.submitShipbuild(context, { playerId, yardId, type, cost: SHIPBUILD_COST[type] }, tx)
    })
    if (Result.isFailure(result)) {
      if (result.error instanceof ShipbuildRollbackError) {
        return Result.Failure(result.error.code)
      }
      this.logger.error("Could not update shipbuilding plan", { gameId, turn, error: result.error })
      return Result.Failure("UNKNOWN")
    }
    return Result.Success(undefined)
  }
}
