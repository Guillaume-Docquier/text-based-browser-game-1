import { Assert, type Branded, branded, Result } from "@guillaume-docquier/tools-ts"
import { and, desc, eq } from "drizzle-orm"
import type { GameId } from "shared/domain/games/GameId.ts"
import type { TurnNumber } from "shared/domain/games/TurnNumber.ts"
import type { PlayerId } from "shared/domain/players/PlayerId.ts"
import { TurnStatus } from "shared/domain/turns/TurnStatus.ts"
import type { Clock } from "#lib/Clock.ts"
import type { Transaction } from "#lib/db/createDb.ts"
import { playersTable, turnsTable } from "#lib/db/schema.ts"

export type GetOrdersForUpdateInput = { gameId: GameId; turn: TurnNumber; playerId: PlayerId }
export type OrdersForUpdate = Branded<"OrdersForUpdate", Readonly<GetOrdersForUpdateInput>>
export type GetOrdersForUpdateResult = Result<OrdersForUpdate, "TURN_NOT_OPEN" | "PLAYER_READY">

export async function getOrdersForUpdate(
  { gameId, turn, playerId }: GetOrdersForUpdateInput,
  clock: Clock,
  tx: Transaction,
): Promise<GetOrdersForUpdateResult> {
  const [latestTurn] = await tx
    .select({ gameId: turnsTable.gameId, turn: turnsTable.turn, status: turnsTable.status, endsAt: turnsTable.endsAt })
    .from(turnsTable)
    .where(eq(turnsTable.gameId, gameId))
    .orderBy(desc(turnsTable.turn))
    .limit(1)
    .for("no key update")
  if (latestTurn?.turn !== turn || latestTurn.status !== TurnStatus.COLLECTING_ACTIONS || latestTurn.endsAt <= clock.now()) {
    return Result.Failure("TURN_NOT_OPEN")
  }

  const [player] = await tx
    .select({ isReady: playersTable.isReady })
    .from(playersTable)
    .where(and(eq(playersTable.gameId, gameId), eq(playersTable.playerId, playerId)))
  Assert.isDefined(player)
  if (player.isReady) {
    return Result.Failure("PLAYER_READY")
  }

  return Result.Success(branded({ gameId: latestTurn.gameId, turn: latestTurn.turn, playerId }))
}
