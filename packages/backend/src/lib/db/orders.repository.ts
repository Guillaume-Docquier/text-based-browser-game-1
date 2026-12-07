import { Assert } from "@guillaume-docquier/tools-ts"
import { and, eq } from "drizzle-orm"
import { AcceptedOrderSchema, type AcceptedOrder, type Order, type OrderId } from "shared/domain/orders/Order.ts"
import type { Transaction } from "./createDb.ts"
import { ordersTable } from "./schema.ts"

type Turn = Pick<AcceptedOrder, "gameId" | "turn">
type Scope = Pick<AcceptedOrder, "gameId" | "turn" | "playerId">

export class OrdersRepository {
  private readonly tx: Transaction
  public constructor(tx: Transaction) {
    this.tx = tx
  }

  public async read(scope: Turn | Scope): Promise<AcceptedOrder[]> {
    const rows = await this.tx
      .select()
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.gameId, scope.gameId),
          eq(ordersTable.turn, scope.turn),
          "playerId" in scope ? eq(ordersTable.playerId, scope.playerId) : undefined,
        ),
      )
      .orderBy(ordersTable.id)
    return rows.map((row) => AcceptedOrderSchema.parse(row))
  }

  public async insert(scope: Scope, payload: Order): Promise<AcceptedOrder> {
    const [row] = await this.tx
      .insert(ordersTable)
      .values({ ...scope, payload })
      .returning()
    Assert.isDefined(row)
    return AcceptedOrderSchema.parse(row)
  }

  public async cancel(scope: Scope, id: OrderId): Promise<boolean> {
    const rows = await this.tx
      .delete(ordersTable)
      .where(
        and(
          eq(ordersTable.gameId, scope.gameId),
          eq(ordersTable.turn, scope.turn),
          eq(ordersTable.playerId, scope.playerId),
          eq(ordersTable.id, id),
        ),
      )
      .returning({ id: ordersTable.id })
    return rows.length === 1
  }

  public async clearTurn({ gameId, turn }: Turn): Promise<void> {
    await this.tx.delete(ordersTable).where(and(eq(ordersTable.gameId, gameId), eq(ordersTable.turn, turn)))
  }
}
