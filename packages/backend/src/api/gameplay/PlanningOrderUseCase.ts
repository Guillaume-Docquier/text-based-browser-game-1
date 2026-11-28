import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import type { CreateTransaction, Transaction } from "#lib/db/createDb.ts"
import type { GameplayRepository, OpenPlanningTurn, PlanningOrderKind } from "./gameplay.repository.ts"

type TurnTarget = { gameId: GameId; turn: number }
type CancelOrder = TurnTarget & { action: "cancel"; orderId: string }
type CommonPlanningError = "TURN_NOT_OPEN" | "ORDER_NOT_FOUND" | "UNKNOWN"

export type PlanningDependencies = {
  createTransaction: CreateTransaction
  gameplayRepository: GameplayRepository
  logger: Logger
}

type OrderPolicy<E extends string> = {
  kind: PlanningOrderKind
  scope: string
  failureMessage: string
  RollbackError: new (code: E | CommonPlanningError) => Error & { code: E | CommonPlanningError }
}

export abstract class PlanningOrderUseCase<Submit extends TurnTarget & { action: "submit" }, E extends string> {
  protected readonly gameplayRepository: GameplayRepository
  private readonly createTransaction: CreateTransaction
  private readonly logger: Logger
  private readonly policy: OrderPolicy<E>

  protected constructor(deps: PlanningDependencies, policy: OrderPolicy<E>) {
    this.gameplayRepository = deps.gameplayRepository
    this.createTransaction = deps.createTransaction
    this.logger = deps.logger.child({ scope: policy.scope })
    this.policy = policy
  }

  public async execute(
    command: Submit | CancelOrder,
    { playerId }: { playerId: PlayerId },
  ): Promise<Result<void, E | CommonPlanningError>> {
    const { gameId, turn } = command
    const outcome = await this.createTransaction(async (tx) => {
      const locked = await this.gameplayRepository.lockOpenTurn({ gameId, turn }, tx)
      if (locked === undefined) {
        throw new this.policy.RollbackError("TURN_NOT_OPEN")
      }
      if (command.action === "cancel") {
        await this.cancel(locked, playerId, command.orderId, tx)
        return
      }
      await this.submit(locked, command, playerId, tx)
    })
    if (Result.isSuccess(outcome)) {
      return Result.Success(undefined)
    }
    if (outcome.error instanceof this.policy.RollbackError) {
      return Result.Failure(outcome.error.code)
    }
    this.logger.error(this.policy.failureMessage, { gameId, turn, error: outcome.error })
    return Result.Failure("UNKNOWN")
  }

  private async cancel(locked: OpenPlanningTurn, playerId: PlayerId, orderId: string, tx: Transaction): Promise<void> {
    const removed = await this.gameplayRepository.cancelOrder(locked, this.policy.kind, { playerId, orderId }, tx)
    if (!removed) {
      throw new this.policy.RollbackError("ORDER_NOT_FOUND")
    }
  }

  protected abstract submit(locked: OpenPlanningTurn, command: Submit, playerId: PlayerId, tx: Transaction): Promise<void>
}
