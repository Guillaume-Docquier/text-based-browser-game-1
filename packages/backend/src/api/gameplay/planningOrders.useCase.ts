import { Result, type Logger } from "@guillaume-docquier/tools-ts"
import type { AcceptedOrder, SubmitOrder } from "shared/domain/orders/Order.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { planTurn } from "shared/turn-planning/planTurn.ts"
import type { CreateTransaction, Transaction } from "#lib/db/createDb.ts"
import type { GameplayRepository, OpenPlanningTurn } from "./gameplay.repository.ts"
import type { CancelOrder } from "./planningOrder.command.ts"
import { PlanningOrderRollbackError, type PlanningOrderError } from "./planningOrder.error.ts"

export class PlanningOrdersUseCase {
  private readonly repository: GameplayRepository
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
    this.repository = gameplayRepository
    this.createTransaction = createTransaction
    this.logger = logger.child({ scope: "planning-orders-use-case" })
  }

  public async submit(command: SubmitOrder, { playerId }: { playerId: PlayerId }): Promise<Result<AcceptedOrder, PlanningOrderError>> {
    return await this.changeOpenPlan(command, async (locked, tx) => {
      const facts = await this.repository.getPlanningFacts(locked, playerId, tx)
      const orders = await this.repository.readPlayerOrders(locked, playerId, tx)
      const result = planTurn(facts, orders).evaluate(command.payload)
      if (Result.isFailure(result)) {
        throw new PlanningOrderRollbackError(result.error)
      }
      return await this.repository.submitOrder(locked, { playerId, payload: command.payload }, tx)
    })
  }

  public async cancel(command: CancelOrder, { playerId }: { playerId: PlayerId }): Promise<Result<void, PlanningOrderError>> {
    return await this.changeOpenPlan(command, async (locked, tx) => {
      if (!(await this.repository.cancelOrder(locked, { playerId, orderId: command.orderId }, tx))) {
        throw new PlanningOrderRollbackError("ORDER_NOT_FOUND")
      }
    })
  }

  private async changeOpenPlan<T>(
    { gameId, turn }: Pick<SubmitOrder, "gameId" | "turn">,
    change: (locked: OpenPlanningTurn, tx: Transaction) => Promise<T>,
  ): Promise<Result<T, PlanningOrderError>> {
    const result = await this.createTransaction(async (tx) => {
      const locked = await this.repository.lockOpenTurn({ gameId, turn }, tx)
      if (locked === undefined) {
        throw new PlanningOrderRollbackError("TURN_NOT_OPEN")
      }
      return await change(locked, tx)
    })
    if (Result.isSuccess(result)) {
      return result
    }
    if (result.error instanceof PlanningOrderRollbackError) {
      return Result.Failure(result.error.code)
    }
    this.logger.error("Could not update player order", { gameId, turn, error: result.error })
    return Result.Failure("UNKNOWN")
  }
}
