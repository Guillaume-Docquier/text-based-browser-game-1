import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { CreateTransaction } from "#lib/db/createDb.ts"
import type { GameplayRepository } from "./gameplay.repository.ts"
import type { SetMineOutputCommand } from "./setMineOutput.command.ts"
import { SetMineOutputRollbackError, type SetMineOutputError } from "./setMineOutput.error.ts"

export class SetMineOutputUseCase {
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
    this.logger = logger.child({ scope: "set-mine-output-use-case" })
  }
  public async execute(command: SetMineOutputCommand, { playerId }: { playerId: PlayerId }): Promise<Result<void, SetMineOutputError>> {
    const { gameId, turn } = command
    const outcome = await this.createTransaction(async (tx) => {
      const locked = await this.gameplayRepository.lockOpenTurn({ gameId, turn }, tx)
      if (locked === undefined) {
        throw new SetMineOutputRollbackError("TURN_NOT_OPEN")
      }
      if (!(await this.gameplayRepository.setMineOutput(locked, { playerId, mineId: command.mineId, output: command.output }, tx))) {
        throw new SetMineOutputRollbackError("MINE_UNAVAILABLE")
      }
    })
    if (Result.isFailure(outcome)) {
      if (outcome.error instanceof SetMineOutputRollbackError) {
        return Result.Failure(outcome.error.code)
      }
      this.logger.error("Could not save mine output", { gameId, turn, error: outcome.error })
      return Result.Failure("UNKNOWN")
    }
    return Result.Success(undefined)
  }
}
